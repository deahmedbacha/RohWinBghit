"""
Download the InsightFace antelopev2 model into the exact flat layout the
library expects:  ./models/models/antelopev2/<*.onnx>

Why this exists: the official antelopev2.zip nests its files an extra level
deep, which breaks InsightFace's built-in auto-download — FaceAnalysis then
raises `assert 'detection' in self.models`. We download, extract, and flatten
the .onnx files ourselves to avoid that.
"""
import os
import shutil
import tempfile
import urllib.request
import zipfile

URL = "https://github.com/deepinsight/insightface/releases/download/v0.7/antelopev2.zip"
DEST = "./models/models/antelopev2"


def safe_extract(zf: zipfile.ZipFile, target_dir: str) -> None:
    """extractall() that refuses archives writing outside target_dir (ZipSlip)."""
    root = os.path.realpath(target_dir)
    for member in zf.infolist():
        path = os.path.realpath(os.path.join(root, member.filename))
        is_symlink = (member.external_attr >> 16) & 0o170000 == 0o120000
        if os.path.commonpath([root, path]) != root or is_symlink or "\\" in member.filename:
            raise RuntimeError(f"Unsafe path in archive: {member.filename!r}")
    zf.extractall(root)


def main() -> None:
    os.makedirs(DEST, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        zip_path = os.path.join(tmp, "antelopev2.zip")
        extract_dir = os.path.join(tmp, "extract")
        os.makedirs(extract_dir)

        print("Downloading antelopev2 model...")
        urllib.request.urlretrieve(URL, zip_path)

        print("Extracting...")
        with zipfile.ZipFile(zip_path) as zf:
            safe_extract(zf, extract_dir)

        # Move every .onnx found (at any nesting depth) flat into DEST
        moved = 0
        for folder, _, names in os.walk(extract_dir):
            for name in names:
                if name.endswith(".onnx"):
                    shutil.move(os.path.join(folder, name), os.path.join(DEST, name))
                    moved += 1

    print(f"Placed {moved} model file(s) in {DEST}: {sorted(os.listdir(DEST))}")
    if moved < 5:
        raise RuntimeError(f"Expected >=5 antelopev2 onnx models, got {moved}")


if __name__ == "__main__":
    main()
