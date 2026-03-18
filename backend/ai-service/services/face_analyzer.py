# services/face_analyzer.py
import insightface
import numpy as np
import cv2
from insightface.app import FaceAnalysis
from typing import Optional


class FaceAnalyzer:
    def __init__(self):
        print("[InsightFace] Loading buffalo_l...")
        self.app = FaceAnalysis(
            name="buffalo_l",
            root="./models",
            providers=["CPUExecutionProvider"]
        )
        self.app.prepare(ctx_id=0, det_size=(320, 320))
        print("[InsightFace] Ready.")

    def _decode(self, img_bytes: bytes) -> Optional[np.ndarray]:
        nparr = np.frombuffer(img_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        return img

    def _get_faces_with_rotation(self, img: np.ndarray):
        """Try 4 orientations — mobile images often lose EXIF rotation."""
        rotations = {
            0: img,
            90: cv2.rotate(img, cv2.ROTATE_90_CLOCKWISE),
            180: cv2.rotate(img, cv2.ROTATE_180),
            270: cv2.rotate(img, cv2.ROTATE_90_COUNTERCLOCKWISE),
        }
        for angle, rotated in rotations.items():
            faces = self.app.get(rotated)
            if faces:
                return faces, rotated, angle
        return [], img, 0

    def extract_embedding(self, img_bytes: bytes, label="image") -> Optional[np.ndarray]:
        img = self._decode(img_bytes)
        if img is None:
            return None

        faces, working_img, angle = self._get_faces_with_rotation(img)
        if not faces:
            print(f"[{label}] No face detected (all rotations)")
            return None

        # BUG FIX: correct area calculation for [x1,y1,x2,y2] bbox
        largest = max(faces, key=lambda f: (f.bbox[2] - f.bbox[0]) * (f.bbox[3] - f.bbox[1]))
        return largest.embedding  # 512-dim

    def extract_embedding_from_frame(self, frame: np.ndarray) -> Optional[np.ndarray]:
        """For video frames — no rotation needed (front camera)."""
        faces = self.app.get(frame)
        if not faces:
            return None
        largest = max(faces, key=lambda f: (f.bbox[2] - f.bbox[0]) * (f.bbox[3] - f.bbox[1]))
        return largest.embedding

    def compare(self, emb1: np.ndarray, emb2: np.ndarray) -> float:
        """Returns cosine similarity (0=different, 1=identical)."""
        e1 = emb1 / np.linalg.norm(emb1)
        e2 = emb2 / np.linalg.norm(emb2)
        return float(np.dot(e1, e2))

    def average_embedding_from_video(
        self, video_path: str, max_frames: int = 10
    ) -> Optional[np.ndarray]:
        """Extract and average embeddings from video frames."""
        cap = cv2.VideoCapture(video_path)
        total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        if total == 0:
            cap.release()
            return None

        # Sample evenly across the video
        sample_indices = np.linspace(0, total - 1, min(max_frames, total), dtype=int)
        embeddings = []

        for idx in sample_indices:
            cap.set(cv2.CAP_PROP_POS_FRAMES, int(idx))
            ret, frame = cap.read()
            if not ret:
                continue
            emb = self.extract_embedding_from_frame(frame)
            if emb is not None:
                embeddings.append(emb)

        cap.release()

        if len(embeddings) < 2:
            print(f"[Video] Only {len(embeddings)} valid frames — insufficient")
            return None

        # Average embedding = more robust than single frame
        avg = np.mean(embeddings, axis=0)
        return avg / np.linalg.norm(avg)

    # --- Legacy methods kept for backward compatibility with /detect-face ---

    def extract_face_embedding(self, img_bytes: bytes, label="image"):
        """Alias for extract_embedding (backward compat)."""
        return self.extract_embedding(img_bytes, label)

    def compare_embeddings(self, emb1: np.ndarray, emb2: np.ndarray) -> float:
        """Returns cosine DISTANCE (0=identical). Backward compat."""
        return 1.0 - self.compare(emb1, emb2)

    def detect_only(self, img_bytes: bytes) -> dict:
        """Quick face detection — used for live camera guidance."""
        img = self._decode(img_bytes)
        if img is None:
            return {"detected": False, "count": 0,
                    "bbox": None, "is_centered": False,
                    "is_close_enough": False, "landmarks": None}

        for angle in [0, 90, 180, 270]:
            if angle == 90:
                working_img = cv2.rotate(img, cv2.ROTATE_90_CLOCKWISE)
            elif angle == 180:
                working_img = cv2.rotate(img, cv2.ROTATE_180)
            elif angle == 270:
                working_img = cv2.rotate(img, cv2.ROTATE_90_COUNTERCLOCKWISE)
            else:
                working_img = img

            h, w = working_img.shape[:2]
            faces = self.app.get(working_img)

            if len(faces) > 0:
                face = faces[0]
                x1, y1, x2, y2 = face.bbox
                face_w = x2 - x1
                face_h = y2 - y1

                bbox = {
                    "x": float(x1 / w), "y": float(y1 / h),
                    "w": float(face_w / w), "h": float(face_h / h)
                }

                face_cx = (x1 + x2) / 2
                face_cy = (y1 + y2) / 2
                img_cx = w / 2
                img_cy = h / 2
                is_centered = (
                    abs(face_cx - img_cx) < w * 0.35 and
                    abs(face_cy - img_cy) < h * 0.35
                )
                is_close_enough = face_h > h * 0.10

                landmarks = None
                if face.kps is not None:
                    kps = face.kps
                    landmarks = {
                        "leftEye": {"x": float(kps[0][0] / w), "y": float(kps[0][1] / h)},
                        "rightEye": {"x": float(kps[1][0] / w), "y": float(kps[1][1] / h)}
                    }

                return {
                    "detected": True,
                    "count": len(faces),
                    "bbox": bbox,
                    "is_centered": is_centered,
                    "is_close_enough": is_close_enough,
                    "landmarks": landmarks,
                    "orientation_fix": angle
                }

        return {"detected": False, "count": 0, "bbox": None,
                "is_centered": False, "is_close_enough": False, "landmarks": None}
