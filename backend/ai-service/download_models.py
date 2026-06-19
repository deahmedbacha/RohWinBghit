"""
Download the InsightFace antelopev2 model into the exact flat layout the
library expects:  ./models/models/antelopev2/<*.onnx>

Why this exists: the official antelopev2.zip nests its files an extra level
deep, which breaks InsightFace's built-in auto-download — FaceAnalysis then
raises `assert 'detection' in self.models`. We download, extract, and flatten
the .onnx files ourselves to avoid that.
"""
import os
import glob
import shutil
import zipfile
import urllib.request

URL = "https://github.com/deepinsight/insightface/releases/download/v0.7/antelopev2.zip"
DEST = "./models/models/antelopev2"
ZIP_PATH = "/tmp/antelopev2.zip"
TMP_DIR = "/tmp/antelopev2_extract"

os.makedirs(DEST, exist_ok=True)

print("Downloading antelopev2 model...")
urllib.request.urlretrieve(URL, ZIP_PATH)

print("Extracting...")
with zipfile.ZipFile(ZIP_PATH) as zf:
    zf.extractall(TMP_DIR)

# Move every .onnx found (at any nesting depth) flat into DEST
moved = 0
for f in glob.glob(os.path.join(TMP_DIR, "**", "*.onnx"), recursive=True):
    shutil.move(f, os.path.join(DEST, os.path.basename(f)))
    moved += 1

print(f"Placed {moved} model file(s) in {DEST}: {sorted(os.listdir(DEST))}")
assert moved >= 5, f"Expected >=5 antelopev2 onnx models, got {moved}"
