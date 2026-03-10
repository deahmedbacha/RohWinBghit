import cv2
import numpy as np

class LivenessDetector:
    """
    Simple passive liveness detection using texture analysis (LBP focus).
    """
    def check(self, img_bytes: bytes) -> float:
        nparr = np.frombuffer(img_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if img is None:
            return 0.0
        
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        
        # Laplacian variance — real faces have more texture than printed photos
        laplacian_var = cv2.Laplacian(gray, cv2.CV_64F).var()
        
        # Normalize to 0-1 (empirical thresholds)
        # Real face selfie: typically 200-1000+
        # Printed photo: typically 20-150
        liveness_score = min(laplacian_var / 500.0, 1.0)
        
        return float(liveness_score)
