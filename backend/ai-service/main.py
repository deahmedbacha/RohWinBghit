from fastapi import FastAPI, File, UploadFile, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
import tempfile
import os

from services.face_analyzer import FaceAnalyzer
from services.liveness_detector import LivenessDetector
from services.antispoof import AntiSpoofDetector
from services.card_validator import CardValidator
from services.fas_model import FASModel, PR_MODEL_PATH
from services.document_checker import DocumentChecker
import uvicorn

app = FastAPI(title="RohWinBghit AI Verification v2")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Security middleware (optional: enable in production) ---
INTERNAL_SECRET = os.environ.get("AI_INTERNAL_SECRET", "")


@app.middleware("http")
async def verify_internal_secret(request: Request, call_next):
    # Only enforce if a secret is configured
    if INTERNAL_SECRET and request.url.path not in ["/health", "/docs", "/openapi.json"]:
        secret = request.headers.get("X-Internal-Secret", "")
        if secret != INTERNAL_SECRET:
            from fastapi.responses import JSONResponse
            return JSONResponse(status_code=403, content={"detail": "Forbidden"})
    return await call_next(request)


# --- Service instances ---
analyzer = FaceAnalyzer()
liveness = LivenessDetector()
antispoof = AntiSpoofDetector()
card_validator = CardValidator()
# CNN anti-spoofing ensemble (primary liveness signal when loaded).
# The bin model over-rejects some genuine phone cameras; the print-replay
# model compensates. Spoofs score near zero on both, so we take the max.
fas = FASModel()
fas_pr = FASModel(PR_MODEL_PATH)
doc_checker = DocumentChecker()


def fas_live_prob(img, bbox) -> float:
    probs = [m.live_probability(img, bbox) for m in (fas, fas_pr) if m.available]
    probs = [p for p in probs if p >= 0.0]
    return max(probs) if probs else -1.0

# --- Thresholds per role ---
THRESHOLDS = {
    "driver":    {"face": 0.65, "liveness": 0.65, "antispoof": 0.60},
    "passenger": {"face": 0.60, "liveness": 0.55, "antispoof": 0.50},
}


# ============================================================
# NEW: Full verification pipeline — accepts uploaded files
# (used by the Express backend via multipart)
# ============================================================

@app.post("/verify-full")
async def verify_full(
    cin_recto: UploadFile = File(...),
    liveness_video: UploadFile = File(...),
    cin_verso: Optional[UploadFile] = File(None),
    role: str = "passenger",
):
    """
    Full identity verification pipeline:
    1. Face match: CIN photo vs video selfie
    2. Liveness: multi-metric video analysis
    3. Anti-spoof: screen/print attack detection
    """
    thresholds = THRESHOLDS.get(role, THRESHOLDS["passenger"])

    # Read CIN recto bytes
    cin_bytes = await cin_recto.read()

    # Save video to temp file
    video_tmp = tempfile.NamedTemporaryFile(suffix=".mp4", delete=False)
    try:
        video_tmp.write(await liveness_video.read())
        video_tmp.flush()
        video_tmp.close()
        video_path = video_tmp.name

        # --- Step 1: Extract CIN face embedding ---
        id_embedding = analyzer.extract_embedding(cin_bytes, label="CIN")
        if id_embedding is None:
            raise HTTPException(status_code=422, detail={
                "code": "NO_FACE_ON_ID",
                "message": "Aucun visage détecté sur la CIN"
            })

        # --- Step 2: Extract selfie embedding from video (averaged) ---
        video_embedding = analyzer.average_embedding_from_video(video_path)
        if video_embedding is None:
            raise HTTPException(status_code=422, detail={
                "code": "NO_FACE_IN_VIDEO",
                "message": "Impossible d'extraire un visage de la vidéo"
            })

        # --- Step 3: Face matching ---
        face_score = analyzer.compare(id_embedding, video_embedding)

        # --- Step 4: Liveness analysis ---
        liveness_score, liveness_details = liveness.check_video(video_path)

        # --- Step 5: Anti-spoof ---
        antispoof_score, antispoof_details = antispoof.analyze(video_path)

        # --- Step 6: Global score ---
        global_score = (
            face_score      * 0.55 +
            liveness_score  * 0.25 +
            antispoof_score * 0.20
        )

        # --- Step 7: Per-check flags ---
        face_ok      = face_score      >= thresholds["face"]
        liveness_ok  = liveness_score  >= thresholds["liveness"]
        antispoof_ok = antispoof_score >= thresholds["antispoof"]

        # Hard fail: if ANY critical check fails completely
        hard_fail = face_score < 0.45 or liveness_score < 0.30

        if hard_fail:
            rejection_reason = (
                "Visage ne correspond pas à la CIN"
                if face_score < 0.45
                else "Vérification de vie échouée"
            )
        else:
            rejection_reason = None

        def to_python(v):
            if hasattr(v, "item"): return v.item() # converts np to python
            return v
            
        def convert_dict(d):
            return {k: to_python(v) for k, v in d.items()}

        return {
            "global_score":     float(round(global_score, 4)),
            "face_score":       float(round(face_score, 4)),
            "liveness_score":   float(round(liveness_score, 4)),
            "antispoof_score":  float(round(antispoof_score, 4)),
            "face_ok":          bool(face_ok),
            "liveness_ok":      bool(liveness_ok),
            "antispoof_ok":     bool(antispoof_ok),
            "hard_fail":        bool(hard_fail),
            "rejection_reason": rejection_reason,
            "details": {
                "liveness":  convert_dict(liveness_details),
                "antispoof": convert_dict(antispoof_details),
            }
        }

    finally:
        if os.path.exists(video_tmp.name):
            os.unlink(video_tmp.name)


# ============================================================
# LEGACY: Original selfie-based verification (kept for compat)
# ============================================================

@app.post("/verify-face")
async def verify_face(
    id_card_image: UploadFile = File(...),
    selfie_image: UploadFile = File(...)
):
    """
    Compare face on ID card vs selfie (legacy endpoint).
    """
    id_bytes = await id_card_image.read()
    selfie_bytes = await selfie_image.read()

    id_embedding = analyzer.extract_embedding(id_bytes, label="id_card")
    if id_embedding is None:
        raise HTTPException(status_code=422, detail={
            "code": "NO_FACE_ON_ID",
            "message": "Aucun visage détecté sur la carte d'identité"
        })

    selfie_frame = analyzer.analyze_frame(selfie_bytes, label="selfie")
    selfie_embedding = selfie_frame["embedding"]
    if selfie_embedding is None:
        raise HTTPException(status_code=422, detail={
            "code": "NO_FACE_ON_SELFIE",
            "message": "Aucun visage détecté sur le selfie"
        })

    # compare() returns raw cosine similarity; decisions use the raw value,
    # the calibrated confidence is what humans (admin UI) see
    similarity = analyzer.compare(id_embedding, selfie_embedding)
    match_confidence = analyzer.similarity_to_confidence(similarity)

    # Liveness: CNN anti-spoofing ensemble on the selfie when available,
    # texture heuristic otherwise
    fas_prob = fas_live_prob(selfie_frame["img"], selfie_frame["bbox"])
    if fas_prob >= 0.0:
        liveness_score = fas_prob
        LIVENESS_THRESHOLD = 0.5
    else:
        liveness_score = liveness.check(selfie_bytes)
        LIVENESS_THRESHOLD = 0.45

    MATCH_THRESHOLD = 0.35  # raw cosine; same person typically 0.45-0.70

    face_matched = similarity >= MATCH_THRESHOLD
    is_live = liveness_score > LIVENESS_THRESHOLD
    verified = face_matched and is_live

    print(
        f"[VERIFY-FACE] verified={'YES' if verified else 'no '} "
        f"match={match_confidence:.3f} (raw_sim={similarity:.3f}) "
        f"liveness={liveness_score:.3f} fas_used={fas_prob >= 0.0}",
        flush=True,
    )

    return {
        "verified": verified,
        "faceMatchScore": round(match_confidence, 4),   # calibrated, human-readable
        "rawSimilarity": round(similarity, 4),          # raw cosine, for audit
        "livenessScore": round(float(liveness_score), 4),
        "faceMatched": face_matched,
        "isLive": is_live,
        "fasUsed": fas_prob >= 0.0,
        "rejectionReason": (
            None if verified else
            "Liveness check failed — photo ou masque détecté" if not is_live else
            "Visage ne correspond pas à la pièce d'identité"
        )
    }


# ============================================================
# Face detection for live camera guidance
# ============================================================

@app.post("/detect-face")
async def detect_face(image: UploadFile = File(...)):
    """Quick check: does this image contain a detectable face?"""
    img_bytes = await image.read()
    res = analyzer.detect_only(img_bytes)
    
    # Helper to convert numpy tags to native python tags
    def to_val(v):
        if hasattr(v, "item"): return v.item()
        return v

    return {
        "faceDetected":  bool(to_val(res["detected"])),
        "faceCount":     int(to_val(res["count"])),
        "isCentered":    bool(to_val(res["is_centered"])),
        "isCloseEnough": bool(to_val(res["is_close_enough"])),
        "boundingBox":   res["bbox"],
        "landmarks":     res["landmarks"]
    }


# ============================================================
# ID Card frame validation (real-time, pre-capture)
# ============================================================

@app.post("/validate-card-frame")
async def validate_card_frame(image: UploadFile = File(...)):
    """Check if camera frame contains a valid ID card."""
    img_bytes = await image.read()
    print(f"\n{'='*60}")
    print(f"[/validate-card-frame] Received image: {len(img_bytes)} bytes, filename={image.filename}")
    result = card_validator.validate_frame(img_bytes)
    print(f"[/validate-card-frame] Result: valid={result['valid']}, confidence={result['confidence']}")
    print(f"[/validate-card-frame] Details: {result['details']}")
    print(f"{'='*60}\n")
    return result


# ============================================================
# Single-frame liveness + antispoof check (real-time, pre-capture)
# ============================================================

@app.post("/check-liveness")
async def check_liveness(image: UploadFile = File(...)):
    """
    Real-time liveness check on a single selfie frame.
    Returns live/not-live decision, score, and optionally the face embedding.
    """
    img_bytes = await image.read()

    # Heuristic texture analysis (fallback / secondary signal)
    liveness_score, liveness_details = liveness.check_image(img_bytes)
    antispoof_score, antispoof_details = antispoof.analyze_single_frame(img_bytes)

    # Face detection + embedding (single pass, bbox reused for the CNN)
    frame = analyzer.analyze_frame(img_bytes, label="liveness_frame")
    embedding = frame["embedding"]
    face_detected = embedding is not None

    # CNN anti-spoofing: primary signal when the models are loaded.
    # Genuine selfies ~0.95+, print/replay attacks ~0.05.
    fas_prob = -1.0
    if face_detected:
        fas_prob = fas_live_prob(frame["img"], frame["bbox"])

    if fas_prob >= 0.0:
        heuristic = liveness_score * 0.6 + antispoof_score * 0.4
        combined = fas_prob * 0.75 + heuristic * 0.25
        live_threshold = 0.65
    else:
        # Heuristic-only fallback (model missing or inference failed):
        # calibrated for genuine phone selfies, see LIVE_THRESHOLD note below
        face_bonus = 1.0 if face_detected else 0.0
        combined = liveness_score * 0.50 + antispoof_score * 0.30 + face_bonus * 0.20
        live_threshold = 0.55

    live = bool(face_detected and combined >= live_threshold)
    print(
        f"[LIVENESS] live={'YES' if live else 'no '} score={combined:.3f} "
        f"(thr={live_threshold}) | fas={fas_prob:.3f} texture={liveness_score:.3f} "
        f"antispoof={antispoof_score:.3f} face={'YES' if face_detected else 'NO'}",
        flush=True,
    )

    # Convert embedding to list for JSON serialization
    embedding_list = embedding.tolist() if embedding is not None else None

    def to_python(v):
        if hasattr(v, "item"):
            return v.item()
        return v

    def convert_dict(d):
        return {k: to_python(v) for k, v in d.items()}

    return {
        # No face = not live, regardless of texture scores (a printed pattern
        # or mask photo can otherwise pass the threshold)
        "live": live,
        "score": round(float(combined), 4),
        "face_detected": face_detected,
        "embedding": embedding_list,
        "details": {
            "fas_prob": round(float(fas_prob), 4),  # -1 = CNN unavailable
            "liveness_score": round(float(liveness_score), 4),
            "antispoof_score": round(float(antispoof_score), 4),
            "threshold": live_threshold,
            "liveness": convert_dict(liveness_details),
            "antispoof": convert_dict(antispoof_details),
        },
    }


# ============================================================
# Face embedding extraction (ID card portrait)
# ============================================================

@app.post("/extract-face")
async def extract_face(image: UploadFile = File(...)):
    """
    Extract the face embedding from an image (used for the ID card portrait
    right after upload, so the live face loop can match against it).
    """
    img_bytes = await image.read()
    emb = analyzer.extract_embedding(img_bytes, label="id_card")
    if emb is None:
        raise HTTPException(status_code=422, detail={
            "code": "NO_FACE",
            "message": "Aucun visage détecté sur l'image"
        })
    print("[EXTRACT-FACE] embedding extracted", flush=True)
    return {"embedding": emb.tolist()}


# ============================================================
# Document authenticity — screen/print photo detection
# ============================================================

@app.post("/check-document")
async def check_document(image: UploadFile = File(...)):
    """Detect whether an ID document was photographed from a screen."""
    img_bytes = await image.read()
    result = doc_checker.analyze(img_bytes)
    print(
        f"[DOCUMENT] screen_suspected={'YES' if result['screen_suspected'] else 'no '} "
        f"score={result['screen_score']:.3f} details={result['details']}",
        flush=True,
    )
    return result


# ============================================================
# Health check
# ============================================================

@app.get("/health")
def health():
    return {"status": "ok", "version": "2.1", "model": "antelopev2"}


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8001, reload=True)
