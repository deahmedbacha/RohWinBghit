# services/face_analyzer.py
try:
    import insightface
    from insightface.app import FaceAnalysis
    HAS_INSIGHTFACE = True
except ImportError:
    print("[WARNING] Insightface not found - running in mock mode for face features")
    HAS_INSIGHTFACE = False

import numpy as np
import cv2
from typing import Optional


class FaceAnalyzer:
    def __init__(self):
        if not HAS_INSIGHTFACE:
            print("[InsightFace MOCK] Using dummy fallback...")
            self.app = None
            return

        # antelopev2: ArcFace ResNet-100 (Glint360K) + SCRFD-10GF detector —
        # upgraded from buffalo_l (ResNet-50) for higher match accuracy
        print("[InsightFace] Loading antelopev2...")
        self.app = FaceAnalysis(
            name="antelopev2",
            root="./models",
            providers=["CPUExecutionProvider"]
        )
        # 640 detector: ID-card portraits are tiny in a full camera frame and
        # 320 misses or poorly localizes them
        self.app.prepare(ctx_id=0, det_size=(640, 640))
        print("[InsightFace] Ready.")

    def _decode(self, img_bytes: bytes) -> Optional[np.ndarray]:
        nparr = np.frombuffer(img_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        return img

    def _get_faces_with_rotation(self, img: np.ndarray):
        """Try 4 orientations — mobile images often lose EXIF rotation."""
        if not HAS_INSIGHTFACE:
            # Mock single fake face bounding box
            h, w = img.shape[:2]
            class DummyFace:
                def __init__(self):
                    self.bbox = [10, 10, w-10, h-10]
                    self.embedding = np.random.rand(512).astype(np.float32)
                    self.kps = np.array([[w/2-20, h/2], [w/2+20, h/2], [w/2, h/2+10], [w/2-10, h/2+30], [w/2+10, h/2+30]])
            return [DummyFace()], img, 0

        rotations = {
            0: img,
            90: cv2.rotate(img, cv2.ROTATE_90_CLOCKWISE),
            180: cv2.rotate(img, cv2.ROTATE_180),
            270: cv2.rotate(img, cv2.ROTATE_90_COUNTERCLOCKWISE),
        }
        # Pick the rotation with the most confident detection — a sideways
        # photo still "detects" a tilted face at the wrong rotation (low
        # det_score) whose embedding is garbage. First-hit ordering returned
        # exactly those.
        best = ([], img, 0, -1.0)
        for angle, rotated in rotations.items():
            faces = self.app.get(rotated)
            if faces:
                top = max(f.det_score for f in faces)
                if top > best[3]:
                    best = (faces, rotated, angle, top)
        return best[0], best[1], best[2]

    # Recognition needs the face at roughly >=112px to produce a usable
    # embedding. ID-card portraits photographed at arm's length are often
    # 40-80px — below this, the embedding is noise (similarity ~0).
    MIN_FACE_PX = 110

    def _zoomed_reextract(self, img: np.ndarray, face, label: str):
        """Re-detect on an upscaled crop around a too-small face."""
        x1, y1, x2, y2 = [int(v) for v in face.bbox[:4]]
        w, h = x2 - x1, y2 - y1
        if w <= 0 or h <= 0:
            return None
        # Expand the crop generously so the detector has context
        mx, my = int(w * 0.8), int(h * 0.8)
        cx1, cy1 = max(0, x1 - mx), max(0, y1 - my)
        cx2, cy2 = min(img.shape[1], x2 + mx), min(img.shape[0], y2 + my)
        crop = img[cy1:cy2, cx1:cx2]
        if crop.size == 0:
            return None
        # Upscale so the face lands around 250px
        scale = max(2.0, 250.0 / max(h, 1))
        crop = cv2.resize(crop, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
        faces = self.app.get(crop) if HAS_INSIGHTFACE else []
        if not faces:
            print(f"[{label}] zoom retry: no face in upscaled crop")
            return None
        best = max(faces, key=lambda f: (f.bbox[2] - f.bbox[0]) * (f.bbox[3] - f.bbox[1]))
        print(f"[{label}] zoom retry: re-extracted at {int(best.bbox[3] - best.bbox[1])}px (was {h}px)")
        return best.embedding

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

        # Tiny face (ID-card portrait in a wide shot): redo on an upscaled crop
        face_h = largest.bbox[3] - largest.bbox[1]
        if HAS_INSIGHTFACE and face_h < self.MIN_FACE_PX:
            zoomed = self._zoomed_reextract(working_img, largest, label)
            if zoomed is not None:
                return zoomed

        return largest.embedding  # 512-dim

    def analyze_frame(self, img_bytes: bytes, label="frame") -> dict:
        """
        Single decode + detection pass returning everything downstream
        consumers need: embedding, face bbox, and the (rotation-corrected)
        BGR image — used by /check-liveness to feed the anti-spoof CNN
        without re-detecting.
        """
        img = self._decode(img_bytes)
        if img is None:
            return {"embedding": None, "bbox": None, "img": None}

        faces, working_img, angle = self._get_faces_with_rotation(img)
        if not faces:
            return {"embedding": None, "bbox": None, "img": working_img}

        largest = max(faces, key=lambda f: (f.bbox[2] - f.bbox[0]) * (f.bbox[3] - f.bbox[1]))
        return {
            "embedding": largest.embedding,
            "bbox": [float(v) for v in largest.bbox[:4]],
            "img": working_img,
        }

    @staticmethod
    def similarity_to_confidence(sim: float) -> float:
        """
        Map raw ArcFace cosine similarity to a human-readable confidence.
        Same person typically lands at sim 0.45-0.70, different people <0.25;
        raw values read as misleadingly low percentages in the admin UI.
        Logistic centered at 0.30: sim 0.45 -> ~0.86, 0.30 -> 0.50, 0.10 -> ~0.08.
        """
        return float(1.0 / (1.0 + np.exp(-12.0 * (sim - 0.30))))

    def extract_embedding_from_frame(self, frame: np.ndarray) -> Optional[np.ndarray]:
        """For video frames — no rotation needed (front camera)."""
        if not HAS_INSIGHTFACE:
            return np.random.rand(512).astype(np.float32)
            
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
            
            if not HAS_INSIGHTFACE:
                faces = []
            else:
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
