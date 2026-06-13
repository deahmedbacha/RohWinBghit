# services/document_checker.py
"""
Document authenticity check: detects ID cards photographed from a SCREEN
(laptop/phone/tablet) instead of the physical card.

Signals, calibrated on real captures (screens 0.80-1.0, physical card ~0.44):
  1. Moiré peaks — LCD pixel grid x camera sensor creates periodic FFT peaks
  2. High-frequency chroma noise — RGB subpixels leak color noise
  3. Bright-region dominance — the emissive display area glows (>180 luma)
     even when the camera exposes well and nothing clips
  4. Overexposed pixel fraction — bonus signal for blown-out displays

A WELL-EXPOSED screen photo defeats the overexposure cue alone (real case:
0.0001 clipped pixels), which is why brightness dominance + moiré + chroma
carry most of the weight.

Output is a WARNING for the admin, never an automatic rejection: glossy
cards under harsh light can trip individual signals.
"""

import cv2
import numpy as np


class DocumentChecker:
    SCREEN_THRESHOLD = 0.65

    def analyze(self, img_bytes: bytes) -> dict:
        nparr = np.frombuffer(img_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if img is None:
            return {"screen_score": 0.0, "screen_suspected": False,
                    "details": {"error": "decode_failed"}}

        # Normalize size so frequency thresholds are comparable across devices
        h, w = img.shape[:2]
        scale = 1600.0 / max(h, w)
        if scale < 1:
            img = cv2.resize(img, None, fx=scale, fy=scale)
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32)
        H, W = gray.shape

        # 1) Emissive overexposure (bonus — absent on well-exposed screen shots)
        over = float((gray > 235).mean())
        over_score = min(over / 0.03, 1.0)

        # 1b) Bright-region dominance: a display glows around the card even
        # without clipping; tables/desks don't (screen ~0.25-0.31, table ~0.10)
        bright_frac = float((gray > 180).mean())
        bright_score = min(bright_frac / 0.25, 1.0)

        # 2) Moiré: strong isolated peaks in the mid/high frequency band
        f = np.fft.fftshift(np.fft.fft2(gray))
        mag = np.abs(f)
        cy, cx = H // 2, W // 2
        mag[cy - 8:cy + 8, cx - 8:cx + 8] = 0
        yy, xx = np.ogrid[:H, :W]
        r = np.sqrt((yy - cy) ** 2 + (xx - cx) ** 2)
        band = (r > min(H, W) * 0.05) & (r < min(H, W) * 0.45)
        band_vals = mag[band]
        bg = band_vals.mean()
        peaks = int((band_vals > bg * 25).sum())
        peaks_score = min(peaks / 300.0, 1.0)

        # 3) High-frequency chroma noise (subpixel artifacts)
        ycrcb = cv2.cvtColor(img, cv2.COLOR_BGR2YCrCb).astype(np.float32)
        chroma_hf = (cv2.Laplacian(ycrcb[:, :, 1], cv2.CV_32F).var()
                     + cv2.Laplacian(ycrcb[:, :, 2], cv2.CV_32F).var()) / 2
        luma_hf = cv2.Laplacian(ycrcb[:, :, 0], cv2.CV_32F).var() + 1e-5
        chroma_ratio = float(chroma_hf / luma_hf)
        chroma_score = min(chroma_ratio / 0.008, 1.0)

        # 4) Refresh banding in row means
        rowm = gray.mean(axis=1)
        rowm -= rowm.mean()
        rfft = np.abs(np.fft.rfft(rowm))
        rfft[0] = 0
        band_peak = float(rfft.max() / (rfft.mean() + 1e-5))

        # band_score intentionally excluded: refresh banding measured LOWER on
        # real well-exposed screen photos than on a physical card — not a signal
        screen_score = (
            peaks_score  * 0.30 +
            chroma_score * 0.25 +
            bright_score * 0.25 +
            over_score   * 0.20
        )

        return {
            "screen_score": round(float(screen_score), 4),
            "screen_suspected": bool(screen_score >= self.SCREEN_THRESHOLD),
            "details": {
                "overexposed": round(over, 4),
                "bright_frac": round(bright_frac, 4),
                "moire_peaks": peaks,
                "chroma_ratio": round(chroma_ratio, 4),
                "band_peak": round(band_peak, 2),
            },
        }
