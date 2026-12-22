# services/video.py
"""Evenly spaced frames of a video file."""

from typing import Iterator

import cv2
import numpy as np

MAX_SIDE = 4096


def sample_frames(video_path: str, count: int) -> Iterator[np.ndarray]:
    """Yield up to `count` BGR frames spread over the whole clip."""
    cap = cv2.VideoCapture(video_path)
    try:
        total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        size = (cap.get(cv2.CAP_PROP_FRAME_WIDTH), cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        if total <= 0 or max(size) > MAX_SIDE:
            return
        for idx in np.linspace(0, total - 1, min(count, total), dtype=int):
            cap.set(cv2.CAP_PROP_POS_FRAMES, int(idx))
            ok, frame = cap.read()
            if ok:
                yield frame
    finally:
        cap.release()
