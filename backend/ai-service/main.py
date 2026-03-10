from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from services.face_analyzer import FaceAnalyzer
from services.liveness_detector import LivenessDetector
import uvicorn

app = FastAPI(title="RohWinBghit Face Verification API")

app.add_middleware(CORSMiddleware, allow_origins=["*"], 
                   allow_methods=["*"], allow_headers=["*"])

analyzer = FaceAnalyzer()
liveness = LivenessDetector()

@app.post("/verify-face")
async def verify_face(
    id_card_image: UploadFile = File(...),   # front of CIN
    selfie_image: UploadFile = File(...)     # user selfie
):
    """
    Compare face on ID card vs selfie.
    Returns similarity score and verification decision.
    """
    id_bytes = await id_card_image.read()
    selfie_bytes = await selfie_image.read()
    
    # Extract face from ID card
    id_face_embedding = analyzer.extract_face_embedding(id_bytes, label="id_card")
    if id_face_embedding is None:
        raise HTTPException(status_code=422, detail={
            "code": "NO_FACE_ON_ID",
            "message": "Aucun visage détecté sur la carte d'identité"
        })
    
    # Extract face from selfie
    selfie_face_embedding = analyzer.extract_face_embedding(selfie_bytes, label="selfie")
    if selfie_face_embedding is None:
        raise HTTPException(status_code=422, detail={
            "code": "NO_FACE_ON_SELFIE", 
            "message": "Aucun visage détecté sur le selfie"
        })
    
    # Compare embeddings (cosine similarity)
    similarity = analyzer.compare_embeddings(id_face_embedding, selfie_face_embedding)
    
    # Liveness check on selfie
    liveness_score = liveness.check(selfie_bytes)
    
    # Decision thresholds
    MATCH_THRESHOLD = 0.40    # InsightFace cosine distance (lower = more similar)
    LIVENESS_THRESHOLD = 0.6  
    
    face_matched = similarity < MATCH_THRESHOLD
    is_live = liveness_score > LIVENESS_THRESHOLD
    
    verified = face_matched and is_live
    
    return {
        "verified": verified,
        "faceMatchScore": round(1 - similarity, 4),  # convert to 0-1 similarity
        "livenessScore": round(liveness_score, 4),
        "faceMatched": face_matched,
        "isLive": is_live,
        "rejectionReason": (
            None if verified else
            "Liveness check failed — photo ou masque détecté" if not is_live else
            "Visage ne correspond pas à la pièce d'identité"
        )
    }

@app.post("/detect-face")
async def detect_face(image: UploadFile = File(...)):
    """
    Quick check: does this image contain a detectable face?
    Used during live camera capture on mobile.
    """
    img_bytes = await image.read()
    result = analyzer.detect_only(img_bytes)
    return {
        "faceDetected": result["detected"],
        "faceCount": result["count"],
        "boundingBox": result["bbox"],
        "isCentered": result["is_centered"],
        "isCloseEnough": result["is_close_enough"],
        "landmarks": result["landmarks"]
    }

@app.get("/health")
def health():
    return {"status": "ok", "model": "insightface-buffalo_l"}

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8001, reload=True)
