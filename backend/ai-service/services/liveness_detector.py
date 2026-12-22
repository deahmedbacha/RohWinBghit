# services/liveness_detector.py
import cv2
import numpy as np
from typing import Tuple

from services.video import sample_frames


class LivenessDetector:
    """
    Multi-metric passive liveness detection.
    Combines texture, frequency, gradient, and motion analysis.
    Works on both images (CIN quick-check) and videos (liveness recording).
    """

    # Below this the clip is a still picture: sensor noise alone stays under it
    MIN_MOTION = 0.15

    def check(self, img_bytes: bytes) -> float:
        """Backward-compatible: analyze a single image."""
        score, _ = self.check_image(img_bytes)
        return score

    def check_image(self, img_bytes: bytes) -> Tuple[float, dict]:
        nparr = np.frombuffer(img_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if img is None:
            return 0.0, {}
        return self._analyze_frame(img)

    def check_video(self, video_path: str) -> Tuple[float, dict]:
        """
        Analyze multiple frames from video.
        Returns aggregated liveness score.
        """
        frame_scores = [self._analyze_frame(frame)[0] for frame in sample_frames(video_path, 8)]
        if not frame_scores:
            return 0.0, {"error": "empty_video"}

        # A photo held in front of the camera is sharp and well lit: without
        # motion no texture score can prove that somebody is there
        motion_bonus = self._compute_motion_score(video_path)
        if motion_bonus < self.MIN_MOTION:
            return 0.0, {
                "frame_scores": frame_scores,
                "motion_bonus": motion_bonus,
                "final_score": 0.0,
                "reason": "no_motion",
            }

        base_score = float(np.mean(frame_scores))
        final_score = min(base_score * 0.8 + motion_bonus * 0.2, 1.0)

        return final_score, {
            "frame_scores": frame_scores,
            "motion_bonus": motion_bonus,
            "final_score": final_score,
        }

    def _analyze_frame(self, img: np.ndarray) -> Tuple[float, dict]:
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

        # 1. Laplacian variance (texture depth)
        lap_var = cv2.Laplacian(gray, cv2.CV_64F).var()
        lap_score = min(lap_var / 500.0, 1.0)

        # 2. Sobel gradient variance (edge richness)
        sobelx = cv2.Sobel(gray, cv2.CV_64F, 1, 0, ksize=3)
        sobely = cv2.Sobel(gray, cv2.CV_64F, 0, 1, ksize=3)
        gradient_var = np.sqrt(sobelx ** 2 + sobely ** 2).var()
        gradient_score = min(gradient_var / 1000.0, 1.0)

        # 3. FFT high-frequency energy (screens have regular patterns)
        f_transform = np.fft.fft2(gray)
        f_shift = np.fft.fftshift(f_transform)
        magnitude = 20 * np.log(np.abs(f_shift) + 1)
        h, w = gray.shape
        center = magnitude[h // 4:3 * h // 4, w // 4:3 * w // 4].mean()
        overall = magnitude.mean()
        freq_score = min(center / (overall + 1e-5) / 3.0, 1.0)

        # 4. Brightness sanity check
        brightness = np.mean(gray)
        if brightness < 30:    # too dark
            return 0.1, {"reason": "too_dark"}
        if brightness > 230:   # overexposed (screen reflection)
            return 0.2, {"reason": "overexposed"}
        brightness_ok = 1.0

        # 5. Screen attack detection (uniform std = possible screen/print)
        std_dev = np.std(gray)
        if std_dev < 15:
            return 0.0, {"reason": "screen_attack_detected"}

        # Weighted combination
        score = (
            lap_score      * 0.40 +
            gradient_score * 0.25 +
            freq_score     * 0.25 +
            brightness_ok  * 0.10
        )

        return float(score), {
            "laplacian": round(lap_var, 2),
            "gradient": round(gradient_var, 2),
            "fft_center": round(float(center), 2),
            "brightness": round(float(brightness), 2),
            "std_dev": round(float(std_dev), 2),
        }

    def _compute_motion_score(self, video_path: str) -> float:
        """
        Motion between frames spread over the whole clip = somebody moved.
        (Neighbouring frames, 33 ms apart, barely differ even for a real person.)
        """
        prev_frame = None
        diffs = []
        for frame in sample_frames(video_path, 15):
            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
            if prev_frame is not None:
                diffs.append(cv2.absdiff(prev_frame, gray).mean())
            prev_frame = gray

        if not diffs:
            return 0.0

        mean_motion = float(np.mean(diffs))
        if mean_motion > 50:
            return 0.3  # too much motion = shaking/unstable
        return min(mean_motion / 20.0, 1.0)
