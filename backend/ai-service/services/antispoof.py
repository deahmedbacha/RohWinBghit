# services/antispoof.py
import cv2
import numpy as np
from typing import Tuple


class AntiSpoofDetector:
    """
    Detects common spoofing attacks:
    - Printed photo (paper attack)
    - Screen replay (phone/tablet)
    - Cropped/partial face attack
    """

    def analyze(self, video_path: str) -> Tuple[float, dict]:
        cap = cv2.VideoCapture(video_path)
        total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        results = []

        sample_indices = np.linspace(0, total - 1, min(6, total), dtype=int)

        for idx in sample_indices:
            cap.set(cv2.CAP_PROP_POS_FRAMES, int(idx))
            ret, frame = cap.read()
            if not ret:
                continue
            results.append(self._analyze_frame(frame))

        cap.release()

        if not results:
            return 0.0, {}

        avg_score = float(np.mean([r[0] for r in results]))
        return avg_score, {"frame_count": len(results)}

    def _analyze_frame(self, img: np.ndarray) -> Tuple[float, dict]:
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        scores = []

        # 1. Color histogram diversity (printed = limited gamut)
        for channel in cv2.split(img):
            hist = cv2.calcHist([channel], [0], None, [256], [0, 256])
            hist = hist / hist.sum()
            entropy = -np.sum(hist * np.log2(hist + 1e-10))
            scores.append(min(entropy / 7.0, 1.0))  # real face ≈ 6-7 bits

        color_score = float(np.mean(scores))

        # 2. Moire pattern detection (screen attack signature)
        # Screens produce regular interference patterns in FFT
        f = np.fft.fft2(gray)
        fshift = np.fft.fftshift(f)
        mag = np.abs(fshift)
        h, w = mag.shape
        # Remove center (DC component)
        mag[h // 2 - 5:h // 2 + 5, w // 2 - 5:w // 2 + 5] = 0
        # High peaks outside center = Moiré pattern
        peak_ratio = mag.max() / (mag.mean() + 1e-5)
        moire_score = 1.0 if peak_ratio < 100 else max(0.0, 1.0 - (peak_ratio - 100) / 1000)

        # 3. Local Binary Pattern variance (texture complexity)
        lbp_var = self._lbp_variance(gray)
        lbp_score = min(lbp_var / 3000.0, 1.0)

        final = color_score * 0.35 + moire_score * 0.35 + lbp_score * 0.30
        return float(final), {
            "color_entropy": round(color_score, 3),
            "moire_score": round(moire_score, 3),
            "lbp_variance": round(lbp_var, 3),
        }

    def analyze_single_frame(self, img_bytes: bytes) -> tuple:
        """Analyze a single image for anti-spoofing (from raw bytes)."""
        nparr = np.frombuffer(img_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if img is None:
            return 0.0, {}
        return self._analyze_frame(img)

    def _lbp_variance(self, gray: np.ndarray) -> float:
        """Simplified Local Binary Pattern variance."""
        lbp_img = np.zeros_like(gray)
        neighbors = [
            (-1, -1), (-1, 0), (-1, 1), (0, 1),
            (1, 1), (1, 0), (1, -1), (0, -1)
        ]
        for i, (dy, dx) in enumerate(neighbors):
            shifted = np.roll(np.roll(gray, dy, axis=0), dx, axis=1)
            lbp_img += ((gray >= shifted).astype(np.uint8) << i)
        return float(lbp_img.var())
