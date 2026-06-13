# services/card_validator.py
"""
ID Card frame validator using OpenCV.
Detects rectangular card shape, checks aspect ratio (85.6×54mm),
and verifies presence of text zones — all without OCR.

Uses multiple detection strategies for robustness:
1. Contour-based quadrilateral detection
2. minAreaRect fallback for noisy contours
3. Edge density analysis as a last resort
"""

import cv2
import numpy as np
import logging

logger = logging.getLogger("card_validator")
logging.basicConfig(level=logging.INFO)
# python_multipart logs every chunk at DEBUG — pure noise that drowns the scores
logging.getLogger("python_multipart").setLevel(logging.WARNING)
logging.getLogger("multipart").setLevel(logging.WARNING)


class CardValidator:
    # Standard ID card: 85.6mm × 54mm
    CARD_ASPECT_RATIO = 85.6 / 54.0  # ~1.585
    ASPECT_TOLERANCE = 0.30  # ±30% (generous for tilted cards)
    MIN_AREA_RATIO = 0.04   # Card must fill at least 4% of image
    VALID_THRESHOLD = 0.35   # Confidence threshold for "valid"

    def validate_frame(self, img_bytes: bytes) -> dict:
        """
        Validate a camera frame for presence of an ID card.
        Returns { valid: bool, confidence: float, details: dict }
        """
        logger.info(f"[CardValidator] Received frame: {len(img_bytes)} bytes")
        nparr = np.frombuffer(img_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if img is None:
            logger.error("[CardValidator] Failed to decode image!")
            return {"valid": False, "confidence": 0.0, "details": {"error": "decode_failed"}}

        img_h, img_w = img.shape[:2]
        img_area = img_h * img_w
        logger.info(f"[CardValidator] Image size: {img_w}x{img_h} ({img_area} px)")

        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        blurred = cv2.GaussianBlur(gray, (5, 5), 0)

        # Try multiple strategies, take the best result
        best_score = 0.0
        best_details = {}

        # Strategy 1: Contour-based with multiple Canny thresholds
        for low, high in [(30, 100), (50, 150), (75, 200)]:
            score, details = self._contour_strategy(blurred, gray, img_area, low, high)
            logger.info(f"  [Contour {low}/{high}] score={score:.4f} details={details}")
            if score > best_score:
                best_score = score
                best_details = details

        # Strategy 2: Adaptive threshold + largest rectangle
        score2, details2 = self._threshold_strategy(blurred, gray, img_area)
        logger.info(f"  [Threshold] score={score2:.4f} details={details2}")
        if score2 > best_score:
            best_score = score2
            best_details = details2

        valid = bool(best_score >= self.VALID_THRESHOLD)
        logger.info(f"[CardValidator] RESULT: valid={valid} confidence={best_score:.4f} (threshold={self.VALID_THRESHOLD})")
        
        # Ensure deep python typings so FastAPI serializer doesn't crash on np.* arrays/bools
        def to_python(v):
            if hasattr(v, "item"): return v.item()
            return v
        
        python_details = {k: to_python(v) for k, v in best_details.items()}
        
        return {
            "valid": valid,
            "confidence": float(round(best_score, 4)),
            "details": python_details,
        }

    def _contour_strategy(self, blurred, gray, img_area, canny_low, canny_high):
        """Find card via contour approximation (quad detection)."""
        edges = cv2.Canny(blurred, canny_low, canny_high)

        # Close gaps in edges
        kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (5, 5))
        edges = cv2.dilate(edges, kernel, iterations=2)
        edges = cv2.erode(edges, kernel, iterations=1)

        contours, _ = cv2.findContours(edges, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)

        # Sort by area descending, check top candidates
        contours = sorted(contours, key=cv2.contourArea, reverse=True)[:15]

        best_score = 0.0
        best_details = {}

        for cnt in contours:
            rect_area = cv2.contourArea(cnt)
            area_ratio = rect_area / img_area
            if area_ratio < self.MIN_AREA_RATIO:
                continue

            # Try multiple epsilon values for approxPolyDP
            peri = cv2.arcLength(cnt, True)
            for eps in [0.02, 0.04, 0.06, 0.08]:
                approx = cv2.approxPolyDP(cnt, eps * peri, True)
                n_vertices = len(approx)

                if n_vertices < 4 or n_vertices > 8:
                    continue

                x, y, w, h = cv2.boundingRect(approx)
                if w == 0 or h == 0:
                    continue

                score, details = self._score_candidate(gray, x, y, w, h, img_area)
                if score > best_score:
                    best_score = score
                    best_details = details
                    break  # found a good approx for this contour

            # Also try minAreaRect as fallback
            if len(cnt) >= 5:
                rect = cv2.minAreaRect(cnt)
                (cx, cy), (rw, rh), angle = rect
                if rw > 0 and rh > 0:
                    x, y, w, h = cv2.boundingRect(cnt)
                    score, details = self._score_candidate(gray, x, y, w, h, img_area)
                    if score > best_score:
                        best_score = score
                        best_details = details

        return best_score, best_details

    def _threshold_strategy(self, blurred, gray, img_area):
        """Find card via adaptive thresholding + largest bright rectangle."""
        # Cards are typically lighter than background
        thresh = cv2.adaptiveThreshold(
            blurred, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
            cv2.THRESH_BINARY, 15, 2
        )

        kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (7, 7))
        closed = cv2.morphologyEx(thresh, cv2.MORPH_CLOSE, kernel, iterations=3)

        contours, _ = cv2.findContours(closed, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)
        contours = sorted(contours, key=cv2.contourArea, reverse=True)[:10]

        best_score = 0.0
        best_details = {}

        for cnt in contours:
            area_ratio = cv2.contourArea(cnt) / img_area
            if area_ratio < self.MIN_AREA_RATIO or area_ratio > 0.95:
                continue

            x, y, w, h = cv2.boundingRect(cnt)
            score, details = self._score_candidate(gray, x, y, w, h, img_area)
            if score > best_score:
                best_score = score
                best_details = details

        return best_score, best_details

    def _edge_density_strategy(self, blurred, gray, img_w, img_h):
        """
        Fallback: check if the center region of the frame (where the card guide is)
        has high edge density and text-like features — signs a card is present.
        """
        # Assume card is roughly centered in the frame guide
        margin_x = int(img_w * 0.10)
        margin_y = int(img_h * 0.25)
        roi = gray[margin_y:img_h - margin_y, margin_x:img_w - margin_x]

        if roi.size == 0:
            return 0.0, {}

        roi_h, roi_w = roi.shape[:2]
        roi_area = roi_h * roi_w

        # Edge density
        edges = cv2.Canny(roi, 50, 150)
        edge_pixels = np.count_nonzero(edges)
        edge_density = edge_pixels / roi_area

        # Text presence in roi
        text_score = self._detect_text_zones(roi)

        # Laplacian variance (sharpness — cards have text/patterns)
        lap_var = cv2.Laplacian(roi, cv2.CV_64F).var()
        sharpness_score = min(lap_var / 500.0, 1.0)

        # Combine: edge density + text + sharpness
        # Lower weight since this is a fallback
        confidence = (
            min(edge_density / 0.08, 1.0) * 0.25 +
            text_score * 0.40 +
            sharpness_score * 0.35
        ) * 0.75  # Discount since no geometric validation

        return confidence, {
            "strategy": "edge_density",
            "edge_density": round(edge_density, 4),
            "text_score": round(text_score, 3),
            "sharpness": round(sharpness_score, 3),
        }

    def _score_candidate(self, gray, x, y, w, h, img_area):
        """Score a bounding rect candidate as a card."""
        long_side = max(w, h)
        short_side = min(w, h)
        if short_side == 0:
            return 0.0, {}

        aspect = long_side / short_side
        rect_area = w * h
        area_ratio = rect_area / img_area

        # Aspect ratio score
        aspect_diff = abs(aspect - self.CARD_ASPECT_RATIO) / self.CARD_ASPECT_RATIO
        if aspect_diff > self.ASPECT_TOLERANCE:
            return 0.0, {}

        aspect_score = max(0.0, 1.0 - aspect_diff / self.ASPECT_TOLERANCE)

        # Area score (bigger = better framed)
        area_score = min(area_ratio / 0.25, 1.0)

        # Text zone detection within candidate
        card_region = gray[y:y+h, x:x+w]
        text_score = self._detect_text_zones(card_region)

        confidence = (
            aspect_score * 0.35 +
            area_score  * 0.30 +
            text_score  * 0.35
        )

        return confidence, {
            "aspect_ratio": round(aspect, 3),
            "aspect_score": round(aspect_score, 3),
            "area_ratio": round(area_ratio, 3),
            "area_score": round(area_score, 3),
            "text_score": round(text_score, 3),
        }

    def _detect_text_zones(self, card_gray: np.ndarray) -> float:
        """
        Detect text-like regions using morphological operations.
        Returns a score 0..1 based on how many text-like blobs are found.
        """
        if card_gray.size == 0:
            return 0.0

        # Adaptive threshold to isolate dark text on light background
        thresh = cv2.adaptiveThreshold(
            card_gray, 255,
            cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
            cv2.THRESH_BINARY_INV, 11, 4
        )

        # Dilate to merge nearby text characters into blobs
        kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (5, 3))
        dilated = cv2.dilate(thresh, kernel, iterations=2)

        contours, _ = cv2.findContours(dilated, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

        card_area = card_gray.shape[0] * card_gray.shape[1]
        min_blob = card_area * 0.0003  # 0.03% of card
        max_blob = card_area * 0.08    # 8% of card

        text_blobs = 0
        for cnt in contours:
            area = cv2.contourArea(cnt)
            if min_blob < area < max_blob:
                x, y, w, h = cv2.boundingRect(cnt)
                ratio = w / (h + 1e-5)
                if 0.2 < ratio < 20.0:
                    text_blobs += 1

        # Normalize: 10+ blobs = strong text presence (lowered from 20)
        return min(text_blobs / 10.0, 1.0)
