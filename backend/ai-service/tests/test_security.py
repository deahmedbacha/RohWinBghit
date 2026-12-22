"""
Security tests of the AI service — no InsightFace needed.
Run from backend/ai-service:  ENV=test AI_MOCK_MODE=true python -m unittest discover tests
"""
import io
import os
import subprocess
import sys
import tempfile
import unittest
import zipfile
from unittest import mock

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SECRET = "s" * 40
os.environ.update(ENV="test", AI_MOCK_MODE="true", AI_INTERNAL_SECRET=SECRET)
sys.path.insert(0, ROOT)
os.chdir(ROOT)

import cv2
import numpy as np
from fastapi import FastAPI, File, UploadFile
from fastapi.testclient import TestClient

import main
import security
from download_models import safe_extract

client = TestClient(main.app)
AUTH = {"X-Internal-Secret": SECRET}
rng = np.random.default_rng(1)
# Contrasted blocks + fine texture
SCENE = cv2.resize(rng.integers(30, 225, (12, 16, 3), dtype=np.uint8), (320, 240), interpolation=cv2.INTER_NEAREST)
SCENE = cv2.add(SCENE, rng.integers(0, 25, SCENE.shape, dtype=np.uint8))


def jpeg(width=320, height=240) -> bytes:
    return cv2.imencode(".jpg", cv2.resize(SCENE, (width, height)))[1].tobytes()


def video(moving: bool) -> bytes:
    """A 2 s clip: a still photo with sensor noise, or a scene that moves."""
    with tempfile.TemporaryDirectory() as tmp:
        path = os.path.join(tmp, "v.mp4")
        out = cv2.VideoWriter(path, cv2.VideoWriter_fourcc(*"mp4v"), 30, (320, 240))
        for i in range(60):
            frame = np.roll(SCENE, i * 3, axis=1) if moving else SCENE
            noise = rng.normal(0, 1, frame.shape)
            out.write(np.clip(frame + noise, 0, 255).astype(np.uint8))
        out.release()
        with open(path, "rb") as f:
            return f.read()


def verify_full(clip: bytes, role="passenger"):
    return client.post("/verify-full", headers=AUTH, data={"role": role}, files={
        "cin_recto": ("cin_recto.jpg", jpeg(), "image/jpeg"),
        "liveness_video": ("liveness.mp4", clip, "video/mp4"),
    })


class Access(unittest.TestCase):
    def test_secret_is_required_everywhere_but_health(self):
        self.assertEqual(client.get("/health").status_code, 200)
        for headers in ({}, {"X-Internal-Secret": "x"}, {"X-Internal-Secret": SECRET + "x"}):
            for path in ("/detect-face", "/verify-full", "/docs", "/openapi.json"):
                self.assertEqual(client.post(path, headers=headers).status_code, 403)

    def test_no_cors(self):
        res = client.get("/health", headers={"Origin": "https://evil.example"})
        self.assertNotIn("access-control-allow-origin", res.headers)

    def boot(self, **env):
        base = {k: v for k, v in os.environ.items() if k not in ("ENV", "AI_MOCK_MODE", "AI_INTERNAL_SECRET")}
        code = "import main; print([r.path for r in main.app.routes])"
        return subprocess.run([sys.executable, "-c", code], cwd=ROOT, env={**base, **env}, capture_output=True, text=True)

    def test_refuses_to_start_unsafely(self):
        weak = self.boot(AI_INTERNAL_SECRET="short")
        self.assertNotEqual(weak.returncode, 0)
        self.assertIn("AI_INTERNAL_SECRET", weak.stderr)
        # Mock mode only exists in tests: elsewhere the missing model is fatal
        with tempfile.TemporaryDirectory() as fake:
            with open(os.path.join(fake, "insightface.py"), "w") as f:
                f.write("raise ImportError('not installed')")
            for env in ("production", "development"):
                res = self.boot(ENV=env, AI_MOCK_MODE="true", AI_INTERNAL_SECRET=SECRET, PYTHONPATH=fake)
                self.assertNotEqual(res.returncode, 0)
                self.assertIn("RuntimeError: InsightFace could not be loaded", res.stderr)

    def test_docs_are_off_in_production(self):
        # A stand-in model, so that the production start-up can be observed
        with tempfile.TemporaryDirectory() as fake:
            os.makedirs(os.path.join(fake, "insightface"))
            open(os.path.join(fake, "insightface", "__init__.py"), "w").close()
            with open(os.path.join(fake, "insightface", "app.py"), "w") as f:
                f.write("class FaceAnalysis:\n def __init__(self, **k): pass\n def prepare(self, **k): pass\n")
            res = self.boot(AI_INTERNAL_SECRET=SECRET, PYTHONPATH=fake)
        self.assertEqual(res.returncode, 0, res.stderr)
        for path in ("/docs", "/redoc", "/openapi.json"):
            self.assertNotIn(f"'{path}'", res.stdout)
        self.assertIn("/verify-full", res.stdout)


class Limits(unittest.TestCase):
    def post(self, data):
        return client.post("/detect-face", headers=AUTH, files={"image": ("frame.jpg", data, "image/jpeg")})

    def test_images(self):
        self.assertTrue(self.post(jpeg()).json()["faceDetected"])
        self.assertEqual(self.post(b"\xff\xd8\xff" + b"0" * security.MAX_IMAGE_BYTES).status_code, 413)
        self.assertEqual(self.post(b"<html></html>").status_code, 422)
        self.assertEqual(self.post(jpeg(4097, 8)).status_code, 413)
        self.assertEqual(self.post(jpeg(8, 4096)).status_code, 200)

    def test_body_is_refused_before_parsing(self):
        app = FastAPI()
        app.add_middleware(security.InternalGate, secret=SECRET, max_body=security.MB)

        @app.post("/upload")
        def upload(image: UploadFile = File(...)):
            raise AssertionError("must not be reached")

        small = TestClient(app)
        res = small.post("/upload", headers={**AUTH, "Content-Length": str(security.MB + 1)}, content=b"x")
        self.assertEqual(res.status_code, 413)

        def chunks():  # no Content-Length
            yield b'--b\r\nContent-Disposition: form-data; name="image"; filename="a.jpg"\r\n\r\n'
            for _ in range(3):
                yield b"0" * (security.MB // 2)
        res = small.post("/upload", headers={**AUTH, "Content-Type": "multipart/form-data; boundary=b"}, content=chunks())
        self.assertEqual(res.status_code, 413)

    def test_video(self):
        self.assertEqual(security.MAX_VIDEO_BYTES, 50 * security.MB)
        with mock.patch.object(security, "MAX_VIDEO_BYTES", 1000):
            self.assertEqual(verify_full(b"0" * 1001).status_code, 413)


class Liveness(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.still, cls.moving = video(False), video(True)

    def fas(self, *probs):
        """Both CNN models answer with the given probabilities."""
        return [mock.patch.object(type(main.fas), "live_probability", autospec=True,
                                  side_effect=lambda m, *_: probs[0] if m is main.fas else probs[1])]

    def run_with(self, clip, *probs, **kw):
        patches = self.fas(*probs)
        for p in patches:
            p.start()
            self.addCleanup(p.stop)
        res = verify_full(clip, **kw)
        self.assertEqual(res.status_code, 200, res.text)
        for p in patches:
            p.stop()
        return res.json()

    def test_models_are_loaded(self):
        self.assertTrue(main.fas.available and main.fas_pr.available)
        self.assertLessEqual(main.fas_live_prob(SCENE, [80, 60, 240, 180]), 1.0)

    def test_manual_review_only_extracts_face(self):
        result = client.post("/extract-video-face", headers=AUTH, files={
            "liveness_video": ("clip.mp4", self.moving, "video/mp4"),
        })
        self.assertEqual(result.status_code, 200)
        self.assertEqual(set(result.json()), {"embedding"})
        self.assertTrue(result.json()["embedding"])

    def test_genuine_clip_passes(self):
        res = self.run_with(self.moving, 0.97, 0.9)
        self.assertFalse(res["hard_fail"], res)
        self.assertAlmostEqual(res["antispoof_score"], 0.9)

    def test_still_photo_fails(self):
        res = self.run_with(self.still, 0.99, 0.99)
        self.assertTrue(res["hard_fail"])
        self.assertEqual(res["liveness_score"], 0)
        self.assertEqual(res["details"]["liveness"]["reason"], "no_motion")

    def test_one_suspicious_model_is_enough(self):
        res = self.run_with(self.moving, 0.99, 0.2)
        self.assertTrue(res["hard_fail"])
        self.assertEqual(res["rejection_reason"], "Photo, écran ou masque détecté")

    def test_driver_thresholds_apply(self):
        self.assertTrue(self.run_with(self.moving, 0.55, 0.55)["antispoof_ok"])
        self.assertFalse(self.run_with(self.moving, 0.55, 0.55, role="driver")["antispoof_ok"])


class Archive(unittest.TestCase):
    def test_zipslip(self):
        for name in ("../evil.onnx", "/tmp/evil.onnx", "a/../../evil.onnx"):
            buffer = io.BytesIO()
            with zipfile.ZipFile(buffer, "w") as zf:
                zf.writestr("ok.onnx", b"1")
                zf.writestr(name, b"2")
            with tempfile.TemporaryDirectory() as tmp, zipfile.ZipFile(buffer) as zf:
                with self.assertRaises(RuntimeError):
                    safe_extract(zf, tmp)
                self.assertEqual(os.listdir(tmp), [])

    def test_normal_archive(self):
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, "w") as zf:
            zf.writestr("antelopev2/det.onnx", b"1")
        with tempfile.TemporaryDirectory() as tmp, zipfile.ZipFile(buffer) as zf:
            safe_extract(zf, tmp)
            self.assertTrue(os.path.isfile(os.path.join(tmp, "antelopev2", "det.onnx")))


if __name__ == "__main__":
    unittest.main()
