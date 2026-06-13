const ResponseUtil = require('../utils/response.util');
const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');
const NotificationService = require('../services/notification.service');
const { encryptFileInPlace, readDecrypted } = require('../utils/secure-file.util');

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8001';

// Role-based global score thresholds (mirror FastAPI thresholds)
const SCORE_THRESHOLDS = {
    driver:    { approve: 0.80, manual_review: 0.60 },
    passenger: { approve: 0.70, manual_review: 0.60 },
};

// Cosine similarity between two Float32Array embeddings
function cosineSim(a, b) {
    let dot = 0, na = 0, nb = 0;
    for (let i = 0; i < a.length; i++) {
        dot += a[i] * b[i];
        na += a[i] * a[i];
        nb += b[i] * b[i];
    }
    return dot / (Math.sqrt(na) * Math.sqrt(nb) + 1e-10);
}

class VerificationController {
    constructor({ db, userModel }) {
        this.db = db;
        this.userModel = userModel;
        // In-memory cache of ID-card face embeddings (userId -> Float32Array),
        // so the real-time face-match loop doesn't hit the DB on every frame
        this._idEmbCache = new Map();
    }

    // ─────────────────────────────────────────────────────────────
    // START — Create or resume a pending verification session
    // ─────────────────────────────────────────────────────────────
    startVerification = async (req, res) => {
        try {
            const userId = req.user?.userId;
            if (!userId) {
                return ResponseUtil.unauthorized(res, 'User identity not found in token');
            }

            // ── Block if already pending ──
            const user = await this.db('users').where({ id: userId }).first();
            if (user && user.identity_status === 'pending') {
                return ResponseUtil.error(res, 'Vérification déjà en attente', 400);
            }

            // ── Find pending/processing session to resume, or create new ──
            const existing = await this.db('identity_verifications')
                .where({ user_id: userId })
                .whereIn('status', ['pending', 'pending_review', 'processing'])
                .first();

            let verificationId;
            if (existing) {
                verificationId = existing.id;
            } else {
                const [newVerif] = await this.db('identity_verifications')
                    .insert({
                        user_id: userId,
                        status: 'pending',
                        attempt_count: 1,
                        created_at: new Date(),
                        updated_at: new Date()
                    })
                    .returning('*');
                verificationId = newVerif ? newVerif.id : null;
            }

            ResponseUtil.success(res, { verificationId }, 'Verification started');
        } catch (error) {
            console.error('Start verification error:', error);
            ResponseUtil.error(res, 'Failed to start verification: ' + error.message);
        }
    };

    // ─────────────────────────────────────────────────────────────
    // UPLOAD CIN (Manual flow)
    // ─────────────────────────────────────────────────────────────
    uploadCin = async (req, res) => {
        try {
            const userId = req.user.userId;

            // Block only if a COMPLETE dossier (ID + selfie) is awaiting review.
            // An incomplete one (user backed out before the face step) must be
            // resumable, otherwise the account is stuck in 'pending' forever.
            const currentUser = await this.db('users').where({ id: userId }).first();
            if (currentUser && currentUser.identity_status === 'pending') {
                const pendingVerif = await this.db('identity_verifications')
                    .where({ user_id: userId })
                    .whereIn('status', ['pending', 'pending_review', 'processing'])
                    .orderBy('created_at', 'desc')
                    .first();
                if (pendingVerif && pendingVerif.selfie_url) {
                    return ResponseUtil.error(res, 'Vérification déjà en attente', 400);
                }
            }

            if (!req.files || !req.files.cin_recto || !req.files.cin_verso) {
                return ResponseUtil.error(res, 'CIN recto and verso are required', 400);
            }

            const cinRectoPath = req.files.cin_recto[0].path;
            const cinVersoPath = req.files.cin_verso[0].path;

            // Extract optional parsed card data from ML Kit OCR on mobile
            const cardData = {};
            const cardFields = ['card_last_name', 'card_first_name', 'card_dob', 'card_expiry', 'card_number'];
            for (const field of cardFields) {
                if (req.body && req.body[field]) {
                    cardData[field] = req.body[field];
                }
            }

            // Document type: Algerian CIN or biometric driver's license
            const documentType = ['cin', 'driver_license'].includes(req.body?.document_type)
                ? req.body.document_type
                : 'cin';
            cardData.document_type = documentType;

            // identity_status drives the mobile flow; verification_status is
            // what the admin queue filters on — it is only set once the selfie
            // is in (uploadFace), so admins never see half-finished dossiers
            await this.db('users')
                .where({ id: userId })
                .update({
                    identity_card_front_url: cinRectoPath,
                    identity_card_back_url: cinVersoPath,
                    verification_status: null,
                    portrait_photo_url: null,
                    identity_status: 'pending'
                });

            // If you still want to track in identity_verifications:
            const existing = await this.db('identity_verifications')
                .where({ user_id: userId })
                .whereIn('status', ['pending', 'processing', 'rejected'])
                .first();

            let verificationId;
            if (existing) {
                await this.db('identity_verifications')
                    .where({ id: existing.id })
                    .update({
                        id_card_front_url: cinRectoPath,
                        id_card_back_url: cinVersoPath,
                        ...cardData,
                        status: 'pending',
                        // fresh attempt — nothing from the previous one may linger
                        // (a rejected attempt's 5% match was resurfacing in the
                        // admin queue alongside the new documents)
                        selfie_url: null,
                        face_match_score: null,
                        liveness_score: null,
                        antispoof_score: null,
                        ai_score: null,
                        ai_raw_result: null,
                        rejection_reason: null,
                        processed_at: null,
                        doc_screen_score: null,
                        doc_screen_warning: false,
                        updated_at: new Date()
                    });
                verificationId = existing.id;
            } else {
                 const [newVerif] = await this.db('identity_verifications')
                    .insert({
                        user_id: userId,
                        id_card_front_url: cinRectoPath,
                        id_card_back_url: cinVersoPath,
                        ...cardData,
                        status: 'pending',
                        attempt_count: 1,
                        updated_at: new Date(),
                        created_at: new Date()
                    })
                    .returning('id');
                verificationId = newVerif.id || newVerif;
            }

            // Seal the documents at rest BEFORE responding — from here on,
            // every consumer goes through readDecrypted()
            try {
                encryptFileInPlace(cinRectoPath);
                encryptFileInPlace(cinVersoPath);
            } catch (encErr) {
                console.error('[SecureFile] CIN encryption failed:', encErr.message);
            }

            ResponseUtil.success(res, { success: true }, 'CIN uploaded successfully, pending face capture');

            // Fire-and-forget: screen-photo detection on both card sides.
            // Result is a warning for the admin, never a rejection.
            this._checkDocumentAuthenticity(verificationId, [cinRectoPath, cinVersoPath])
                .catch(err => console.error('[DocCheck] failed (non-blocking):', err.message));

            // Fire-and-forget: extract the ID portrait embedding so the face
            // step can match the live camera against the card in real time
            this._idEmbCache.delete(userId);
            this._extractIdFaceEmbedding(userId, cinRectoPath)
                .catch(err => console.error('[IDFace] extraction failed (non-blocking):', err.message));
        } catch (error) {
            console.error('Upload CIN error:', error);
            ResponseUtil.error(res, 'Failed to upload CIN: ' + error.message);
        }
    };

    // ─────────────────────────────────────────────────────────────
    // ID FACE EMBEDDING (async) — enables real-time match in the
    // face capture loop
    // ─────────────────────────────────────────────────────────────
    _extractIdFaceEmbedding = async (userId, cinRectoPath) => {
        const form = new FormData();
        form.append('image', readDecrypted(cinRectoPath), { filename: 'id.jpg', contentType: 'image/jpeg' });

        const res = await axios.post(`${AI_SERVICE_URL}/extract-face`, form, {
            headers: {
                ...form.getHeaders(),
                'X-Internal-Secret': process.env.AI_INTERNAL_SECRET || '',
            },
            timeout: 30000,
        });

        if (!res.data?.embedding) return;
        const f32 = Float32Array.from(res.data.embedding);
        const buf = Buffer.from(f32.buffer);

        await this.db('face_embeddings').where({ user_id: userId, source: 'id_card' }).del();
        await this.db('face_embeddings').insert({
            user_id: userId,
            embedding: buf,
            source: 'id_card',
        });
        this._idEmbCache.set(userId, f32);
        console.log(`[IDFace] embedding stored for user=${userId}`);
    };

    // Load the ID-card embedding (memory cache, then DB)
    _getIdEmbedding = async (userId) => {
        const cached = this._idEmbCache.get(userId);
        if (cached) return cached;

        const row = await this.db('face_embeddings')
            .where({ user_id: userId, source: 'id_card' })
            .first();
        if (!row?.embedding) return null;

        const buf = row.embedding;
        const f32 = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
        this._idEmbCache.set(userId, f32);
        return f32;
    };

    // ─────────────────────────────────────────────────────────────
    // DOCUMENT AUTHENTICITY (async) — screen-photo detection
    // ─────────────────────────────────────────────────────────────
    _checkDocumentAuthenticity = async (verificationId, imagePaths) => {
        let maxScore = null;
        for (const imgPath of imagePaths) {
            if (!imgPath || !fs.existsSync(imgPath)) continue;
            try {
                const form = new FormData();
                form.append('image', readDecrypted(imgPath), { filename: 'doc.jpg', contentType: 'image/jpeg' });
                const res = await axios.post(`${AI_SERVICE_URL}/check-document`, form, {
                    headers: {
                        ...form.getHeaders(),
                        'X-Internal-Secret': process.env.AI_INTERNAL_SECRET || '',
                    },
                    timeout: 20000,
                });
                const score = res.data?.screen_score;
                if (typeof score === 'number' && (maxScore === null || score > maxScore)) {
                    maxScore = score;
                }
            } catch (err) {
                console.error(`[DocCheck] AI call failed for ${imgPath}:`, err.message);
            }
        }

        if (maxScore === null) return;

        const warning = maxScore >= 0.65;
        await this.db('identity_verifications')
            .where({ id: verificationId })
            .update({
                doc_screen_score: maxScore,
                doc_screen_warning: warning,
                updated_at: new Date(),
            });
        console.log(`[DocCheck] verification=${verificationId} screen_score=${maxScore} warning=${warning}`);
    };

    // ─────────────────────────────────────────────────────────────
    // UPLOAD FACE (Manual flow)
    // ─────────────────────────────────────────────────────────────
    uploadFace = async (req, res) => {
        try {
            const userId = req.user.userId;

            if (!req.file) {
                return ResponseUtil.error(res, 'Selfie image is required', 400);
            }

            const selfiePath = req.file.path;

            const existing = await this.db('identity_verifications')
                .where({ user_id: userId, status: 'pending' })
                .orderBy('created_at', 'desc')
                .first();

            // ── AI face match BEFORE committing anything: an impostor selfie
            // must bounce immediately and never reach the admin queue ──
            let match = null;
            if (existing && existing.id_card_front_url && fs.existsSync(existing.id_card_front_url)) {
                try {
                    const matchForm = new FormData();
                    matchForm.append('id_card_image', readDecrypted(existing.id_card_front_url), { filename: 'id.jpg', contentType: 'image/jpeg' });
                    matchForm.append('selfie_image', readDecrypted(selfiePath), { filename: 'selfie.jpg', contentType: 'image/jpeg' });

                    const matchRes = await axios.post(`${AI_SERVICE_URL}/verify-face`, matchForm, {
                        headers: {
                            ...matchForm.getHeaders(),
                            'X-Internal-Secret': process.env.AI_INTERNAL_SECRET || '',
                        },
                        timeout: 30000,
                    });
                    match = matchRes.data;
                } catch (matchErr) {
                    const detail = matchErr.response?.data?.detail;
                    if (detail?.code === 'NO_FACE_ON_SELFIE') {
                        // Bad capture — ask the user to retake, nothing committed
                        fs.unlink(selfiePath, () => {});
                        return ResponseUtil.error(res, 'Aucun visage détecté sur le selfie. Reprenez la photo.', 422,
                            { code: 'NO_FACE' });
                    }
                    if (detail?.code === 'NO_FACE_ON_ID') {
                        // Unreadable ID photo (glare, blur, screen) — without a
                        // readable portrait there is nothing to verify against;
                        // send the user back to rescan instead of queueing junk
                        fs.unlink(selfiePath, () => {});
                        return ResponseUtil.error(res, 'Photo de la pièce illisible — rescannez votre pièce d\'identité.', 422,
                            { code: 'ID_UNREADABLE' });
                    }
                    // AI service down: fall through to manual review
                    console.error('Face match scoring failed (manual review fallback):', detail?.message || matchErr.message);
                }
            }

            // ── HARD MISMATCH: clearly a different person (same person scores
            // raw >= 0.45; impostors ~0.0). Reject instantly, reset the user
            // back to the ID step, keep the evidence for the fraud trail ──
            const rawSim = match?.rawSimilarity;
            if (match && typeof rawSim === 'number' && rawSim < 0.25) {
                const reason = 'Le visage ne correspond pas à la pièce d\'identité';

                // The selfie is kept as fraud evidence — seal it at rest
                try { encryptFileInPlace(selfiePath); } catch (e) { console.error('[SecureFile] selfie encryption failed:', e.message); }

                await this.db.transaction(async trx => {
                    if (existing) {
                        await trx('identity_verifications').where({ id: existing.id }).update({
                            selfie_url: selfiePath,
                            face_match_score: match.faceMatchScore ?? null,
                            liveness_score: match.livenessScore ?? null,
                            antispoof_score: match.livenessScore ?? null,
                            ai_score: match.faceMatchScore ?? null,
                            ai_raw_result: JSON.stringify(match),
                            status: 'rejected',
                            rejection_reason: reason,
                            attempt_count: (existing.attempt_count || 1) + 1,
                            processed_at: new Date(),
                            updated_at: new Date(),
                        });
                    }
                    // Pull the dossier OUT of the admin queue and let the user
                    // restart cleanly from the ID scan
                    await trx('users').where({ id: userId }).update({
                        identity_status: 'unverified',
                        verification_status: null,
                        identity_rejection_reason: null,
                        updated_at: new Date(),
                    });
                });

                // Fraud audit trail — outside the transaction so a failure
                // here can't poison the committed state
                if (existing) {
                    await this.db('fraud_events').insert({
                        user_id: userId,
                        verification_id: existing.id,
                        event_type: 'face_mismatch',
                        severity: 'high',
                        reason,
                        ai_scores: JSON.stringify({
                            face_confidence: match.faceMatchScore,
                            raw_similarity: match.rawSimilarity,
                            liveness: match.livenessScore,
                        }),
                        created_at: new Date(),
                    }).catch(err => console.error('[Verification] fraud_events insert failed:', err.message));
                }

                console.log(`[Verification] FACE MISMATCH user=${userId} raw_sim=${rawSim} — bounced, not queued for admin`);
                return ResponseUtil.error(res, 'Ce visage ne correspond pas à la pièce d\'identité scannée.', 422, {
                    code: 'FACE_MISMATCH',
                    matchScore: match.faceMatchScore,
                });
            }

            // ── LIVENESS FAILED on the final selfie: retake, nothing committed ──
            if (match && match.isLive === false) {
                fs.unlink(selfiePath, () => {});
                return ResponseUtil.error(res, 'Vérification de vie échouée. Reprenez le selfie avec un meilleur éclairage.', 422,
                    { code: 'LIVENESS_FAILED' });
            }

            // ── OK (verified, ambiguous, or AI unavailable) → commit and queue
            // for admin review with whatever scores we have ──
            // Seal the selfie at rest before it becomes referenced anywhere
            try { encryptFileInPlace(selfiePath); } catch (e) { console.error('[SecureFile] selfie encryption failed:', e.message); }

            await this.db('users')
                .where({ id: userId })
                .update({
                    portrait_photo_url: selfiePath,
                    verification_status: 'pending',
                    identity_status: 'pending'
                });

            if (existing) {
                await this.db('identity_verifications')
                    .where({ id: existing.id })
                    .update({
                        selfie_url: selfiePath,
                        ...(match ? {
                            face_match_score: match.faceMatchScore ?? null,
                            liveness_score: match.livenessScore ?? null,
                            // the liveness value IS the anti-spoof CNN output —
                            // fill both so the admin card shows no dash
                            antispoof_score: match.livenessScore ?? null,
                            ai_score: match.faceMatchScore ?? null,
                            rejection_reason: match.verified ? null : (match.rejectionReason || null),
                            ai_raw_result: JSON.stringify(match),
                            processed_at: new Date(),
                        } : {}),
                        updated_at: new Date()
                    });
            }

            // Respond now — embedding extraction runs in the background
            ResponseUtil.success(res, {
                success: true,
                faceMatchScore: match?.faceMatchScore ?? null,
            }, 'Face uploaded successfully. Pending verification.');

            // Fire-and-forget: store the face embedding for future re-checks
            this._storeFaceEmbedding(userId, selfiePath)
                .catch(err => console.error('Face embedding extraction failed (non-blocking):', err.message));
        } catch (error) {
            console.error('Upload Face error:', error);
            ResponseUtil.error(res, 'Failed to upload face: ' + error.message);
        }
    };

    // ─────────────────────────────────────────────────────────────
    // FACE EMBEDDING (async) — for future duplicate/fraud checks
    // ─────────────────────────────────────────────────────────────
    _storeFaceEmbedding = async (userId, selfiePath) => {
        const form = new FormData();
        form.append('image', readDecrypted(selfiePath), { filename: 'selfie.jpg', contentType: 'image/jpeg' });

        const aiRes = await axios.post(`${AI_SERVICE_URL}/check-liveness`, form, {
            headers: {
                ...form.getHeaders(),
                'X-Internal-Secret': process.env.AI_INTERNAL_SECRET || '',
            },
            timeout: 15000,
        });

        if (aiRes.data && aiRes.data.embedding) {
            const embeddingFloat32 = new Float32Array(aiRes.data.embedding);
            const embeddingBuffer = Buffer.from(embeddingFloat32.buffer);

            // Scoped to selfie — the id_card embedding must survive
            await this.db('face_embeddings').where({ user_id: userId, source: 'selfie' }).del();
            await this.db('face_embeddings').insert({
                user_id: userId,
                embedding: embeddingBuffer,
                source: 'selfie',
                quality_score: aiRes.data.score || null,
            });
        }
    };

    // ─────────────────────────────────────────────────────────────
    // SUBMIT VIDEO — Full pipeline: CIN + liveness video
    // The AI call runs async; client polls /status
    // ─────────────────────────────────────────────────────────────
    submitVideo = async (req, res) => {
        try {
            console.log(`[Verification] POST /submit-video - User: ${req.user.userId}`);
            const userId = req.user.userId;
            const role = req.body.role || 'passenger'; // 'driver' | 'passenger'

            if (!req.files || !req.files.cin_recto) {
                return ResponseUtil.error(res, 'CIN recto required', 400);
            }
            if (!req.files.liveness_video) {
                return ResponseUtil.error(res, 'Liveness video required', 400);
            }
            if (!req.files.cin_verso) {
                return ResponseUtil.error(res, 'CIN verso (back side) required', 400);
            }

            const cinRectoPath = req.files.cin_recto[0].path;
            const cinVersoPath = req.files.cin_verso ? req.files.cin_verso[0].path : null;
            const videoPath = req.files.liveness_video[0].path;

            // Block if a processing verification already exists
            const existing = await this.db('identity_verifications')
                .where({ user_id: userId })
                .whereIn('status', ['pending', 'processing'])
                .first();

            if (existing && existing.status === 'processing') {
                return ResponseUtil.error(res, 'Vérification déjà en cours', 400);
            }

            // Create or update verification record
            let verificationId;
            if (existing) {
                // Resume existing pending
                await this.db('identity_verifications')
                    .where({ id: existing.id })
                    .update({
                        id_card_front_url: cinRectoPath,
                        id_card_back_url: cinVersoPath,
                        video_url: videoPath,
                        role,
                        status: 'processing',
                        updated_at: new Date(),
                    });
                verificationId = existing.id;
            } else {
                const [newVerif] = await this.db('identity_verifications')
                    .insert({
                        user_id: userId,
                        status: 'processing',
                        role,
                        id_card_front_url: cinRectoPath,
                        id_card_back_url: cinVersoPath,
                        video_url: videoPath,
                        attempt_count: 1,
                        created_at: new Date(),
                        updated_at: new Date(),
                    })
                    .returning('*');
                verificationId = newVerif.id;
            }

            // Respond immediately; AI runs async
            ResponseUtil.success(res, { verificationId }, 'Vérification en cours');

            // Fire-and-forget AI pipeline
            this._runAIPipeline(verificationId, userId, role, cinRectoPath, cinVersoPath, videoPath)
                .catch(err => {
                    console.error(`[Verification] AI pipeline error for ${verificationId}:`, err.message);
                    this.db('identity_verifications')
                        .where({ id: verificationId })
                        .update({ status: 'error', updated_at: new Date() })
                        .catch(() => {});
                    this.db('users')
                        .where({ id: userId })
                        .update({ identity_status: 'error' })
                        .catch(() => {});
                });

        } catch (error) {
            console.error('Submit video error:', error);
            ResponseUtil.error(res, 'Failed to submit verification: ' + error.message);
        }
    };

    // ─────────────────────────────────────────────────────────────
    // AI PIPELINE (async, runs after response sent)
    // ─────────────────────────────────────────────────────────────
    _runAIPipeline = async (verificationId, userId, role, cinRectoPath, cinVersoPath, videoPath) => {
        try {
            const form = new FormData();
            form.append('cin_recto', fs.createReadStream(cinRectoPath));
            form.append('liveness_video', fs.createReadStream(videoPath));
            if (cinVersoPath) {
                form.append('cin_verso', fs.createReadStream(cinVersoPath));
            }
            form.append('role', role);

            const response = await axios.post(`${AI_SERVICE_URL}/verify-full`, form, {
                headers: {
                    ...form.getHeaders(),
                    'X-Internal-Secret': process.env.AI_INTERNAL_SECRET || '',
                },
                timeout: 90000, // 90s — video processing
                maxContentLength: Infinity,
                maxBodyLength: Infinity,
            });
            const ai = response.data;

            const thresholds = SCORE_THRESHOLDS[role] || SCORE_THRESHOLDS.passenger;

            // Hard fail
            let newStatus;
            let rejectionReason = ai.rejection_reason || null;

            if (ai.hard_fail) {
                newStatus = 'rejected';
            } else if (ai.global_score >= thresholds.approve) {
                newStatus = 'verified';
            } else if (ai.global_score >= thresholds.manual_review) {
                newStatus = 'pending_review'; // admin manual review
            } else {
                newStatus = 'rejected';
                rejectionReason = rejectionReason || 'Score de confiance insuffisant';
            }

            const userIdentityStatus =
                newStatus === 'verified' ? 'verified' :
                newStatus === 'pending_review' ? 'pending' :
                'rejected';

            await this.db.transaction(async trx => {
                await trx('identity_verifications')
                    .where({ id: verificationId })
                    .update({
                        status: newStatus,
                        face_match_score: ai.face_score,
                        liveness_score: ai.liveness_score,
                        ai_score: ai.global_score,
                        antispoof_score: ai.antispoof_score,
                        ai_raw_result: JSON.stringify(ai),
                        rejection_reason: rejectionReason,
                        processed_at: new Date(),
                        updated_at: new Date(),
                    });

                await trx('users')
                    .where({ id: userId })
                    .update({
                        identity_status: userIdentityStatus,
                        identity_rejection_reason: rejectionReason,
                        ...(newStatus === 'verified' ? { identity_verified_at: new Date() } : {}),
                    });
            });

            // FIXED: dispatch user-facing FCM + in-app notification per KYC decision (was silent before)
            try {
                if (newStatus === 'verified') {
                    await NotificationService.dispatch(this.db, {
                        userId,
                        type: 'identity_verified',
                        title: 'Identité vérifiée ✅',
                        message: role === 'driver'
                            ? 'Bienvenue Conducteur ! Votre profil est certifié.'
                            : 'Votre identité a été vérifiée avec succès.',
                        data: { verificationId, role },
                        actionUrl: '/profile',
                        icon: 'verified_user',
                        color: 'green',
                        channel: 'all',
                    });
                } else if (newStatus === 'pending_review') {
                    await NotificationService.dispatch(this.db, {
                        userId,
                        type: 'identity_review',
                        title: 'Vérification en cours d\'examen',
                        message: 'Votre dossier est transmis à notre équipe. Réponse sous 24h.',
                        data: { verificationId },
                        icon: 'hourglass_top',
                        color: 'amber',
                        channel: 'all',
                    });
                } else if (newStatus === 'rejected') {
                    await NotificationService.dispatch(this.db, {
                        userId,
                        type: 'identity_rejected',
                        title: 'Échec de la vérification',
                        message: rejectionReason || 'Votre vérification a échoué. Vous pouvez réessayer.',
                        data: { verificationId, reason: rejectionReason },
                        actionUrl: '/verification/rejected',
                        icon: 'gpp_bad',
                        color: 'red',
                        channel: 'all',
                    });

                    // FIXED: persist FraudEvent for audit trail
                    await this.db('fraud_events').insert({
                        user_id: userId,
                        verification_id: verificationId,
                        event_type: ai.hard_fail ? 'hard_fail' : 'low_score',
                        severity: ai.hard_fail ? 'high' : 'medium',
                        reason: rejectionReason,
                        ai_scores: JSON.stringify({
                            global: ai.global_score,
                            face: ai.face_score,
                            liveness: ai.liveness_score,
                            antispoof: ai.antispoof_score,
                        }),
                        created_at: new Date(),
                    });

                    // FIXED: broadcast alert to every admin
                    const admins = await this.db('users').where({ role: 'admin' }).select('id');
                    await NotificationService.dispatchBulk(
                        this.db,
                        admins.map(a => ({
                            userId: a.id,
                            type: 'system',
                            title: '⚠️ Fraude KYC détectée',
                            message: `Rejet utilisateur ${userId} — ${rejectionReason || 'score faible'}`,
                            data: { verificationId, targetUserId: userId, reason: rejectionReason },
                            actionUrl: `/admin/verifications/${verificationId}`,
                            icon: 'security',
                            color: 'red',
                            channel: 'all',
                        }))
                    );
                }
            } catch (notifErr) {
                // FIXED: notification failure must NOT break the verification decision
                console.error(`[Verification] Notification dispatch failed for ${verificationId}:`, notifErr.message);
            }

            console.log('────────────────────────────────────────────────────────');
            console.log(`[VERIFICATION DONE] ID: ${verificationId}`);
            console.log(`[USER] ${userId} | [ROLE] ${role}`);
            console.log(`[RESULT] ${newStatus.toUpperCase()}`);
            console.log(`[SCORES]`);
            console.log(`  └─ Face Match:  ${ai.face_score.toFixed(4)}`);
            console.log(`  └─ Liveness:    ${ai.liveness_score.toFixed(4)}`);
            console.log(`  └─ Anti-Spoof:  ${ai.antispoof_score.toFixed(4)}`);
            console.log(`  └─ GLOBAL:      ${ai.global_score.toFixed(4)}`);
            if (rejectionReason) console.log(`[REASON] ${rejectionReason}`);
            console.log('────────────────────────────────────────────────────────');
        } catch (err) {
            console.error(`[Verification] AI call failed:`, err.message);
            throw err;
        }
    };

    // ─────────────────────────────────────────────────────────────
    // STATUS — Polled by mobile client
    // ─────────────────────────────────────────────────────────────
    getStatus = async (req, res) => {
        try {
            const userId = req.user.userId;
            const user = await this.db('users').where({ id: userId }).first();

            // identity_status is the source of truth when terminal (verified/rejected) —
            // some flows (AI pipeline, legacy admin approve) only update identity_status.
            const identityStatus = user?.identity_status;
            const rawStatus = (identityStatus === 'verified' || identityStatus === 'rejected')
                ? identityStatus
                : (user?.verification_status || identityStatus || 'none');
            // Normalize: admin sets 'approved' but mobile expects 'verified'
            const normalizedStatus = rawStatus === 'approved' ? 'verified' : rawStatus;

            // Next step for an in-progress dossier: tells the mobile app whether
            // the user still has to do the face scan, or is just waiting on admin
            let nextStep = null; // null = nothing to do
            if (normalizedStatus === 'pending') {
                const verif = await this.db('identity_verifications')
                    .where({ user_id: userId })
                    .whereIn('status', ['pending', 'pending_review', 'processing'])
                    .orderBy('created_at', 'desc')
                    .first();
                if (!verif || !verif.id_card_front_url) nextStep = 'id_card';
                else if (!verif.selfie_url) nextStep = 'face';
            }

            ResponseUtil.success(res, {
                status: normalizedStatus,
                verified: normalizedStatus === 'verified',
                identityStatus: normalizedStatus,
                nextStep,
                rejectionReason: user?.verification_notes || user?.identity_rejection_reason,
                confidence: null,
                attemptCount: 1,
            });
        } catch (error) {
            console.error('Get status error:', error);
            ResponseUtil.error(res, 'Failed to get status');
        }
    };

    // ─────────────────────────────────────────────────────────────
    // DETECT FACE — Live camera guidance (existing, unchanged)
    // ─────────────────────────────────────────────────────────────
    detectFace = async (req, res) => {
        try {
            if (!req.file) return ResponseUtil.error(res, 'Image required', 400);

            const framePath = req.file.path;
            const form = new FormData();
            form.append('image', fs.createReadStream(framePath));

            try {
                const response = await axios.post(`${AI_SERVICE_URL}/detect-face`, form, {
                    headers: form.getHeaders(),
                    timeout: 5000
                });

                fs.unlink(framePath, (err) => {
                    if (err) console.error('Failed to clear temp frame:', err);
                });

                return ResponseUtil.success(res, response.data, 'Face detection result');
            } catch (aiError) {
                fs.unlink(framePath, () => { });
                console.error('AI Service Error (Detect):', aiError.message);
                return ResponseUtil.error(res, 'Face analysis service unreachable', 503);
            }
        } catch (error) {
            console.error('Detect face error:', error);
            ResponseUtil.error(res, 'Failed to detect face');
        }
    };

    // ─────────────────────────────────────────────────────────────
    // LEGACY: Submit selfie (Phase 1 flow — kept for backward compat)
    // ─────────────────────────────────────────────────────────────
    submitSelfie = async (req, res) => {
        try {
            const userId = req.user.userId;
            if (!req.file) return ResponseUtil.error(res, 'Selfie image required', 400);

            const selfiePath = req.file.path;

            const verification = await this.db('identity_verifications')
                .where({ user_id: userId, status: 'pending' })
                .orderBy('created_at', 'desc')
                .first();

            if (!verification) return ResponseUtil.error(res, 'No pending verification found', 404);
            if (!verification.id_card_front_url) return ResponseUtil.error(res, 'ID card not uploaded yet', 400);

            const form = new FormData();
            form.append('id_card_image', fs.createReadStream(verification.id_card_front_url));
            form.append('selfie_image', fs.createReadStream(selfiePath));

            let aiResult;
            try {
                const response = await axios.post(`${AI_SERVICE_URL}/verify-face`, form, {
                    headers: form.getHeaders(),
                    timeout: 20000
                });
                aiResult = response.data;
            } catch (aiError) {
                console.error('AI Service Error:', aiError.message);
                return ResponseUtil.error(res, 'Face analysis service unreachable', 503);
            }

            const status = aiResult.verified ? 'pending_review' : 'rejected';
            const userIdentityStatus = aiResult.verified ? 'pending' : 'rejected';

            await this.db.transaction(async trx => {
                await trx('identity_verifications')
                    .where({ id: verification.id })
                    .update({
                        selfie_url: selfiePath,
                        face_match_score: aiResult.faceMatchScore,
                        liveness_score: aiResult.livenessScore,
                        status,
                        rejection_reason: aiResult.rejectionReason,
                        updated_at: new Date()
                    });

                await trx('users')
                    .where({ id: userId })
                    .update({
                        identity_status: userIdentityStatus,
                        identity_rejection_reason: aiResult.rejectionReason
                    });
            });

            ResponseUtil.success(res, aiResult, 'Selfie submitted');
        } catch (error) {
            console.error('Submit selfie error:', error);
            ResponseUtil.error(res, 'Failed to submit selfie');
        }
    };

    // ─────────────────────────────────────────────────────────────
    // VALIDATE CARD FRAME — Real-time ID card detection
    // ─────────────────────────────────────────────────────────────
    validateCardFrame = async (req, res) => {
        try {
            if (!req.file) {
                console.error('[validateCardFrame] No file in request!');
                return ResponseUtil.error(res, 'Image required', 400);
            }

            const framePath = req.file.path;
            console.log(`[validateCardFrame] Received file: ${framePath} (${req.file.size} bytes)`);
            const form = new FormData();
            form.append('image', fs.createReadStream(framePath));

            try {
                console.log(`[validateCardFrame] Sending to AI service: ${AI_SERVICE_URL}/validate-card-frame`);
                const response = await axios.post(`${AI_SERVICE_URL}/validate-card-frame`, form, {
                    headers: {
                        ...form.getHeaders(),
                        'X-Internal-Secret': process.env.AI_INTERNAL_SECRET || '',
                    },
                    timeout: 5000,
                });

                console.log(`[validateCardFrame] AI response:`, JSON.stringify(response.data));
                fs.unlink(framePath, () => {});
                return ResponseUtil.success(res, response.data, 'Card validation result');
            } catch (aiError) {
                fs.unlink(framePath, () => {});
                console.error('[validateCardFrame] AI Service Error:', aiError.message);
                if (aiError.response) {
                    console.error('[validateCardFrame] AI response status:', aiError.response.status);
                    console.error('[validateCardFrame] AI response data:', JSON.stringify(aiError.response.data));
                }
                return ResponseUtil.error(res, 'Card validation service unreachable', 503);
            }
        } catch (error) {
            console.error('[validateCardFrame] Unexpected error:', error);
            ResponseUtil.error(res, 'Failed to validate card frame');
        }
    };

    // ─────────────────────────────────────────────────────────────
    // CHECK LIVENESS — Real-time face liveness + antispoof
    // ─────────────────────────────────────────────────────────────
    checkLiveness = async (req, res) => {
        try {
            if (!req.file) return ResponseUtil.error(res, 'Image required', 400);

            const framePath = req.file.path;
            const form = new FormData();
            form.append('image', fs.createReadStream(framePath));

            try {
                const response = await axios.post(`${AI_SERVICE_URL}/check-liveness`, form, {
                    headers: {
                        ...form.getHeaders(),
                        'X-Internal-Secret': process.env.AI_INTERNAL_SECRET || '',
                    },
                    timeout: 8000,
                });

                fs.unlink(framePath, () => {});

                const data = response.data;

                // Real-time match against the ID-card portrait: lets the app
                // auto-capture when the SAME person is live in front of the
                // camera, and bounce impostors before anything is uploaded
                let matchRaw = null;
                let matchScore = null;
                try {
                    if (data.face_detected && Array.isArray(data.embedding)) {
                        const idEmb = await this._getIdEmbedding(req.user.userId);
                        if (idEmb) {
                            matchRaw = cosineSim(Float32Array.from(data.embedding), idEmb);
                            // same logistic calibration as /verify-face
                            matchScore = 1 / (1 + Math.exp(-12 * (matchRaw - 0.30)));
                        }
                    }
                } catch (matchErr) {
                    console.error('[Liveness] frame match failed (non-blocking):', matchErr.message);
                }

                console.log(`[Liveness] user=${req.user?.userId} live=${data.live} score=${data.score} face=${data.face_detected} fas=${data.details?.fas_prob} matchRaw=${matchRaw === null ? '-' : matchRaw.toFixed(3)}`);
                return ResponseUtil.success(res, {
                    live: data.live,
                    score: data.score,
                    faceDetected: data.face_detected,
                    matchRaw,
                    matchScore: matchScore === null ? null : Math.round(matchScore * 1000) / 1000,
                }, 'Liveness check result');
            } catch (aiError) {
                fs.unlink(framePath, () => {});
                console.error('AI Service Error (Liveness):', aiError.message);

                // Mock only when explicitly enabled — a dead AI service must not
                // silently pass the liveness check (see KYC mock bypass removal)
                if (process.env.MOCK_AI === 'true') {
                    console.warn('[checkLiveness] Development fallback used!');
                    return ResponseUtil.success(res, {
                        live: true,
                        score: 0.98,
                        faceDetected: true,
                    }, 'Liveness check result (MOCK)');
                }

                return ResponseUtil.error(res, 'Liveness service unreachable', 503);
            }
        } catch (error) {
            console.error('Check liveness error:', error);
            ResponseUtil.error(res, 'Failed to check liveness');
        }
    };

    // ─────────────────────────────────────────────────────────────
    // RESET — Allow rejected users to restart verification
    // ─────────────────────────────────────────────────────────────
    resetVerification = async (req, res) => {
        try {
            const userId = req.user?.userId;
            if (!userId) return ResponseUtil.unauthorized(res, 'User identity not found');

            const user = await this.db('users').where({ id: userId }).first();
            if (!user) return ResponseUtil.notFound(res, 'User not found');

            if (user.identity_status !== 'rejected') {
                return ResponseUtil.error(res, 'Seules les vérifications rejetées peuvent être réinitialisées', 400);
            }

            await this.db.transaction(async trx => {
                // Reset user status
                await trx('users').where({ id: userId }).update({
                    identity_status: 'unverified',
                    identity_rejection_reason: null,
                    verification_status: null,
                    updated_at: new Date(),
                });

                // Mark latest rejected verification as reset
                const latestRejected = await trx('identity_verifications')
                    .where({ user_id: userId, status: 'rejected' })
                    .orderBy('created_at', 'desc')
                    .first();

                if (latestRejected) {
                    await trx('identity_verifications')
                        .where({ id: latestRejected.id })
                        .update({ status: 'reset', updated_at: new Date() });
                }

                // Clean up old face embeddings
                await trx('face_embeddings').where({ user_id: userId }).del();
            });

            ResponseUtil.success(res, { success: true }, 'Vérification réinitialisée');
        } catch (error) {
            console.error('Reset verification error:', error);
            ResponseUtil.error(res, 'Failed to reset verification: ' + error.message);
        }
    };

    // ─────────────────────────────────────────────────────────────
    // ADMIN: Manual review queue & decisions
    // ─────────────────────────────────────────────────────────────
    adminApprove = async (req, res) => {
        try {
            const { id } = req.params;
            await this.db.transaction(async trx => {
                const ve = await trx('identity_verifications').where({ id }).first();
                if (!ve) throw new Error('Not found');

                await trx('identity_verifications').where({ id }).update({
                    status: 'verified',
                    reviewed_at: new Date(),
                    reviewed_by: req.user.userId
                });

                await trx('users').where({ id: ve.user_id }).update({
                    identity_status: 'verified',
                    identity_verified_at: new Date()
                });
            });
            ResponseUtil.success(res, { success: true }, 'Approved');
        } catch (error) {
            ResponseUtil.error(res, error.message);
        }
    };

    adminReject = async (req, res) => {
        try {
            const { id } = req.params;
            const { reason } = req.body;
            await this.db.transaction(async trx => {
                const ve = await trx('identity_verifications').where({ id }).first();
                if (!ve) throw new Error('Not found');

                await trx('identity_verifications').where({ id }).update({
                    status: 'rejected',
                    rejection_reason: reason,
                    reviewed_at: new Date(),
                    reviewed_by: req.user.userId
                });

                await trx('users').where({ id: ve.user_id }).update({
                    identity_status: 'rejected',
                    identity_rejection_reason: reason
                });
            });
            ResponseUtil.success(res, { success: true }, 'Rejected');
        } catch (error) {
            ResponseUtil.error(res, error.message);
        }
    };

    adminGetQueue = async (req, res) => {
        try {
            const queue = await this.db('identity_verifications as iv')
                .join('users as u', 'u.id', 'iv.user_id')
                .where('iv.status', 'pending_review')
                .orderBy('iv.created_at', 'asc')
                .select(
                    'iv.*',
                    'u.first_name',
                    'u.last_name',
                    'u.email',
                    'u.phone'
                );
            ResponseUtil.success(res, queue, 'Manual review queue');
        } catch (error) {
            ResponseUtil.error(res, error.message);
        }
    };
}

module.exports = VerificationController;
