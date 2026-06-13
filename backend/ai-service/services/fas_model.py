# services/fas_model.py
"""
CNN-based face anti-spoofing (MiniFASNet architecture, CelebA-Spoof training).
Model: AntiSpoofing_bin_1.5_128.onnx from hairymax/Face-AntiSpoofing (MIT).

Input: a face crop whose bbox is expanded by 1.5x, letterboxed to 128x128.
Output: softmax over [live, spoof] — index 0 is the live probability.

This replaces the hand-tuned texture heuristics as the primary liveness
signal: genuine selfies score ~0.95+, print/replay attacks ~0.05.
"""

import os
import cv2
import numpy as np

try:
    import onnxruntime as ort
    HAS_ORT = True
except ImportError:
    HAS_ORT = False

_MODELS_DIR = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "models", "antispoof"
)
MODEL_PATH = os.path.join(_MODELS_DIR, "AntiSpoofing_bin_1.5_128.onnx")
PR_MODEL_PATH = os.path.join(_MODELS_DIR, "AntiSpoofing_print-replay_1.5_128.onnx")


class FASModel:
    INPUT_SIZE = 128
    BBOX_INCREASE = 1.5  # must match the "1.5" the model was trained with

    def __init__(self, model_path: str = MODEL_PATH):
        self.session = None
        self.input_name = None
        if not HAS_ORT:
            print("[FAS] onnxruntime missing — model disabled")
            return
        if not os.path.isfile(model_path):
            print(f"[FAS] model not found at {model_path} — model disabled")
            return
        try:
            self.session = ort.InferenceSession(model_path, providers=["CPUExecutionProvider"])
            self.input_name = self.session.get_inputs()[0].name
            print(f"[FAS] {os.path.basename(model_path)} ready")
        except Exception as e:
            print(f"[FAS] failed to load model: {e}")
            self.session = None

    @property
    def available(self) -> bool:
        return self.session is not None

    def _crop_face(self, img: np.ndarray, bbox) -> np.ndarray:
        """
        Crop the face bbox expanded by BBOX_INCREASE as a SQUARE, padding with
        black where the square exceeds the image — exactly like the reference
        `increased_crop` the model was trained with. Clamping instead of
        padding shifts the face off-center and wrecks prediction stability
        (selfie faces fill the frame, so the expanded box overflows often).
        """
        real_h, real_w = img.shape[:2]
        x1, y1, x2, y2 = bbox[:4]
        w, h = x2 - x1, y2 - y1
        side = int(max(w, h) * self.BBOX_INCREASE)
        xc, yc = x1 + w / 2, y1 + h / 2
        x, y = int(xc - side / 2), int(yc - side / 2)

        cx1, cy1 = max(0, x), max(0, y)
        cx2 = min(real_w, x + side)
        cy2 = min(real_h, y + side)
        crop = img[cy1:cy2, cx1:cx2]
        # Pad to the full square so the face stays centered
        return cv2.copyMakeBorder(
            crop,
            cy1 - y, side - (cy2 - y),
            cx1 - x, side - (cx2 - x),
            cv2.BORDER_CONSTANT, value=[0, 0, 0],
        )

    def _preprocess(self, crop: np.ndarray) -> np.ndarray:
        """Letterbox to 128x128, scale to [0,1], CHW, batch dim."""
        new_size = self.INPUT_SIZE
        old_size = crop.shape[:2]
        ratio = float(new_size) / max(old_size)
        scaled = (int(old_size[1] * ratio), int(old_size[0] * ratio))  # (w, h)
        img = cv2.resize(crop, scaled)
        dw, dh = new_size - scaled[0], new_size - scaled[1]
        top, bottom = dh // 2, dh - dh // 2
        left, right = dw // 2, dw - dw // 2
        img = cv2.copyMakeBorder(img, top, bottom, left, right,
                                 cv2.BORDER_CONSTANT, value=[0, 0, 0])
        img = img.transpose(2, 0, 1).astype(np.float32) / 255.0
        return np.expand_dims(img, axis=0)

    def live_probability(self, img: np.ndarray, bbox) -> float:
        """
        Returns P(live face) in [0,1] for the face at `bbox` in BGR image `img`.
        Returns -1.0 if the model is unavailable or inference fails.
        """
        if not self.available:
            return -1.0
        try:
            crop = self._crop_face(img, bbox)
            if crop.size == 0:
                return -1.0
            logits = self.session.run(None, {self.input_name: self._preprocess(crop)})[0]
            exp = np.exp(logits - logits.max())
            probs = (exp / exp.sum()).flatten()
            return float(probs[0])  # class 0 = live
        except Exception as e:
            print(f"[FAS] inference error: {e}")
            return -1.0
