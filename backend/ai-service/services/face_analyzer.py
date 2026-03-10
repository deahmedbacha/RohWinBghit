import insightface
import numpy as np
import cv2
from insightface.app import FaceAnalysis

class FaceAnalyzer:
    def __init__(self):
        print("[InsightFace] Loading model buffalo_l...")
        self.app = FaceAnalysis(
            name="buffalo_l",           # best accuracy model
            root="./models",
            providers=["CPUExecutionProvider"]  # use CUDAExecutionProvider if GPU
        )
        self.app.prepare(ctx_id=0, det_size=(320, 320)) # Reduced for speed
        print("[InsightFace] Model loaded.")

    def _bytes_to_bgr(self, img_bytes: bytes) -> np.ndarray:
        nparr = np.frombuffer(img_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        return img

    def extract_face_embedding(self, img_bytes: bytes, label="image"):
        img = self._bytes_to_bgr(img_bytes)
        if img is None:
            return None
        faces = self.app.get(img)
        if len(faces) == 0:
            print(f"[{label}] No faces detected")
            return None
        # Take the largest face (most prominent)
        largest = max(faces, key=lambda f: f.bbox[2] * f.bbox[3])
        return largest.embedding  # 512-dim vector

    def compare_embeddings(self, emb1: np.ndarray, emb2: np.ndarray) -> float:
        """Returns cosine DISTANCE (0=identical, 1=completely different)"""
        emb1 = emb1 / np.linalg.norm(emb1)
        emb2 = emb2 / np.linalg.norm(emb2)
        cosine_similarity = np.dot(emb1, emb2)
        cosine_distance = 1 - cosine_similarity
        return float(cosine_distance)

    def detect_only(self, img_bytes: bytes) -> dict:
        img = self._bytes_to_bgr(img_bytes)
        if img is None:
            return {"detected": False, "count": 0, 
                    "bbox": None, "is_centered": False,
                    "is_close_enough": False, "landmarks": None}
        
        # Try original and then rotations if needed (often orientation is lost in bytes)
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
                
                # Normalized bbox
                bbox = {
                    "x": float(x1 / w), "y": float(y1 / h),
                    "w": float(face_w / w), "h": float(face_h / h)
                }
                
                # Center check - even more permissive
                face_cx = (x1 + x2) / 2
                face_cy = (y1 + y2) / 2
                img_cx = w / 2
                img_cy = h / 2
                is_centered = (
                    abs(face_cx - img_cx) < w * 0.35 and 
                    abs(face_cy - img_cy) < h * 0.35
                )
                
                # Size check: 10% instead of 15%
                is_close_enough = face_h > h * 0.10
                
                landmarks = None
                if face.kps is not None:
                    kps = face.kps
                    landmarks = {
                        "leftEye":  {"x": float(kps[0][0]/w), "y": float(kps[0][1]/h)},
                        "rightEye": {"x": float(kps[1][0]/w), "y": float(kps[1][1]/h)}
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

        return {"detected": False, "count": 0, "bbox": None, "is_centered": False, "is_close_enough": False, "landmarks": None}
