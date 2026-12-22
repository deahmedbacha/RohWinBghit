const ResponseUtil = require('../utils/response.util');
const { stageFace, decideFace } = require('../utils/boarding-face.util');
const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const logger = require('../config/logger');
const NotificationService = require('../services/notification.service');
const { fitForAi } = require('../utils/ai-image.util');
const { readDecrypted } = require('../utils/secure-file.util');
const { sealUploads, documentRef, resolveDocumentPath } = require('../utils/protected-file.util');

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8001';

const SCORE_THRESHOLDS = require('../utils/identity-thresholds');

/** Decrypted content of a stored document reference. */
const readDocument = (ref) => {
    const filePath = resolveDocumentPath(ref);
    if (!filePath) throw new Error('Invalid document reference');
    return readDecrypted(filePath);
};

/** POST a form to the AI service, always authenticated with the internal secret. */
const postToAi = (endpoint, form, options = {}) => axios.post(`${AI_SERVICE_URL}${endpoint}`, form, {
    ...options,
    headers: { ...form.getHeaders(), 'X-Internal-Secret': process.env.AI_INTERNAL_SECRET || '' },
});

/** Send one camera frame to the AI service. */
const postFrame = async (endpoint, framePath, timeout) => {
    const form = new FormData();
    form.append('image', await fitForAi(await fs.promises.readFile(framePath)), { filename: 'frame.jpg', contentType: 'image/jpeg' });
    return postToAi(endpoint, form, { timeout });
};

/** Biometric frames are temporary: they never outlive the request. */
const discard = (file) => (file?.path ? fs.promises.unlink(file.path).catch(() => {}) : undefined);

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

    // START — Create or resume a pending verification session
    startVerification = async (req, res) => {
        try {
            const userId = req.user?.userId;
            if (!userId) {
                return ResponseUtil.unauthorized(res, 'User identity not found in token');
            }

            // Block if already pending
            const user = await this.db('users').where({ id: userId }).first();
            if (user && user.identity_status === 'pending') {
                return ResponseUtil.error(res, 'Vérification déjà en attente', 400);
            }

            // Find pending/processing session to resume, or create new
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
            logger.error('Start verification error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to start verification');
        }
    };

    // UPLOAD CIN (Manual flow)
    uploadCin = async (req, res) => {
        try {
            const userId = req.user.userId;

            if (!req.files || !req.files.cin_recto || !req.files.cin_verso) {
                return ResponseUtil.error(res, 'CIN recto and verso are required', 400);
            }

            // Seal the documents at rest BEFORE they are referenced anywhere —
            // every consumer goes through readDocument()
            await sealUploads([req.files.cin_recto[0], req.files.cin_verso[0]]);
            const cinRectoPath = documentRef(req.files.cin_recto[0]);
            const cinVersoPath = documentRef(req.files.cin_verso[0]);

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

            const verificationId = await this.db.transaction(async trx => {
                await trx('users').where({ id: userId }).forUpdate().first();
                const current = await trx('identity_verifications').where({ user_id: userId })
                    .whereIn('status', ['pending', 'pending_review', 'processing'])
                    .orderBy('created_at', 'desc').first();
                if (current && (current.status !== 'pending' || current.selfie_url)) return null;
                await trx('users').where({ id: userId }).update({
                    identity_card_front_url: cinRectoPath, identity_card_back_url: cinVersoPath,
                    verification_status: null, portrait_photo_url: null, identity_status: 'pending',
                });
                const data = {
                    id_card_front_url: cinRectoPath, id_card_back_url: cinVersoPath,
                    ...cardData, doc_screen_score: null, doc_screen_warning: false, updated_at: new Date(),
                };
                if (current) {
                    await trx('identity_verifications').where({ id: current.id }).update(data);
                    return current.id;
                }
                const [created] = await trx('identity_verifications').insert({
                    ...data, user_id: userId, status: 'pending',
                }).returning('id');
                return created.id;
            });
            if (!verificationId) {
                await Promise.all(Object.values(req.files).flat().map(discard));
                return ResponseUtil.conflict(res, 'Vérification déjà en attente');
            }

            ResponseUtil.success(res, { success: true }, 'CIN uploaded successfully, pending face capture');

            // Fire-and-forget: screen-photo detection on both card sides.
            // Result is a warning for the admin, never a rejection.
            this._checkDocumentAuthenticity(verificationId, [cinRectoPath, cinVersoPath])
                .catch(err => logger.error('[DocCheck] failed (non-blocking)', { error: err.message }));

            // Fire-and-forget: extract the ID portrait embedding so the face
            // step can match the live camera against the card in real time
            this._idEmbCache.delete(userId);
            this._extractIdFaceEmbedding(userId, cinRectoPath)
                .catch(err => logger.error('[IDFace] extraction failed (non-blocking)', { error: err.message }));
        } catch (error) {
            logger.error('Upload CIN error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to upload CIN');
        }
    };

    // ID FACE EMBEDDING (async) — enables real-time match in the
    // face capture loop
    _extractIdFaceEmbedding = async (userId, cinRectoPath) => {
        const form = new FormData();
        form.append('image', await fitForAi(await readDocument(cinRectoPath)), { filename: 'id.jpg', contentType: 'image/jpeg' });

        const res = await postToAi('/extract-face', form, {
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
        logger.info(`[IDFace] embedding stored for user=${userId}`);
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

    // DOCUMENT AUTHENTICITY (async) — screen-photo detection
    _checkDocumentAuthenticity = async (verificationId, imagePaths) => {
        let maxScore = null;
        for (const imgPath of imagePaths) {
            if (!imgPath) continue;
            try {
                const form = new FormData();
                form.append('image', await fitForAi(await readDocument(imgPath)), { filename: 'doc.jpg', contentType: 'image/jpeg' });
                const res = await postToAi('/check-document', form, {
                    timeout: 20000,
                });
                const score = res.data?.screen_score;
                if (typeof score === 'number' && (maxScore === null || score > maxScore)) {
                    maxScore = score;
                }
            } catch (err) {
                logger.error(`[DocCheck] AI call failed for ${imgPath}`, { error: err.message });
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
        logger.info(`[DocCheck] verification=${verificationId} screen_score=${maxScore} warning=${warning}`);
    };

    // UPLOAD FACE (Manual flow)
    uploadFace = async (req, res) => {
        try {
            const userId = req.user.userId;

            if (!req.file) {
                return ResponseUtil.error(res, 'Selfie image is required', 400);
            }

            // Sealed right away: the selfie is never stored in clear
            await sealUploads([req.file]);
            const selfiePath = documentRef(req.file);

            const existing = await this.db('identity_verifications')
                .where({ user_id: userId, status: 'pending' })
                .orderBy('created_at', 'desc')
                .first();

            const prior = await this.db('identity_verifications')
                .where({ user_id: userId, status: 'verified' }).orderBy('created_at', 'desc').first();
            const reference = existing?.id_card_front_url || prior?.id_card_front_url || prior?.selfie_url;
            if (!reference) {
                await discard(req.file);
                return ResponseUtil.badRequest(res, 'Veuillez d’abord photographier votre pièce d’identité.');
            }

            // AI face match BEFORE committing anything: an impostor selfie
            // must bounce immediately and never reach the admin queue
            let match = null;
            try {
                const matchForm = new FormData();
                matchForm.append('id_card_image', await fitForAi(await readDocument(reference)), { filename: 'id.jpg', contentType: 'image/jpeg' });
                matchForm.append('selfie_image', await fitForAi(await readDocument(selfiePath)), { filename: 'selfie.jpg', contentType: 'image/jpeg' });

                const matchRes = await postToAi('/verify-face', matchForm, {
                    timeout: 30000,
                });
                match = matchRes.data;
            } catch (matchErr) {
                const detail = matchErr.response?.data?.detail;
                if (detail?.code === 'NO_FACE_ON_SELFIE') {
                    // Bad capture — ask the user to retake, nothing committed
                    await discard(req.file);
                    return ResponseUtil.error(res, 'Aucun visage détecté sur le selfie. Reprenez la photo.', 422,
                        { code: 'NO_FACE' });
                }
                if (detail?.code === 'NO_FACE_ON_ID') {
                    // Unreadable ID photo (glare, blur, screen) — without a
                    // readable portrait there is nothing to verify against;
                    // send the user back to rescan instead of queueing junk
                    await discard(req.file);
                    return ResponseUtil.error(res, 'Photo de la pièce illisible — rescannez votre pièce d\'identité.', 422,
                        { code: 'ID_UNREADABLE' });
                }
                // AI service down: fall through to manual review
                logger.error('Face match scoring failed (manual review fallback)', { error: detail?.message || matchErr.message });
            }

            // HARD MISMATCH: clearly a different person (same person scores
            // raw >= 0.45; impostors ~0.0). Reject instantly, reset the user
            // back to the ID step, keep the evidence for the fraud trail
            const rawSim = match?.rawSimilarity;
            if (match && typeof rawSim === 'number' && rawSim < 0.25) {
                const reason = 'Le visage ne correspond pas à la pièce d\'identité';

                // Keep evidence only if it is attached to the pending dossier.
                const retained = await this.db.transaction(async trx => {
                    await trx('users').where({ id: userId }).forUpdate().first();
                    if (!existing) return;
                    const pending = await trx('identity_verifications').where({ id: existing.id, status: 'pending' }).first();
                    if (!pending || pending.id_card_front_url !== existing.id_card_front_url) return;
                    await decideFace(trx, userId, existing.id, false);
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
                    // Pull the dossier OUT of the admin queue and let the user
                    // restart cleanly from the ID scan
                    await trx('users').where({ id: userId }).update({
                        identity_status: 'unverified',
                        verification_status: null,
                        identity_rejection_reason: null,
                        updated_at: new Date(),
                    });
                    return true;
                });
                if (!retained) await discard(req.file);

                // Fraud audit trail — outside the transaction so a failure
                // here can't poison the committed state
                if (retained) {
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
                    }).catch(err => logger.error('[Verification] fraud_events insert failed', { error: err.message }));
                }

                logger.info(`[Verification] FACE MISMATCH user=${userId} raw_sim=${rawSim} — bounced, not queued for admin`);
                return ResponseUtil.error(res, 'Ce visage ne correspond pas à la pièce d\'identité scannée.', 422, {
                    code: 'FACE_MISMATCH',
                    matchScore: match.faceMatchScore,
                });
            }

            // LIVENESS FAILED on the final selfie: retake, nothing committed
            if (match && match.isLive === false) {
                await discard(req.file);
                return ResponseUtil.error(res, 'Vérification de vie échouée. Reprenez le selfie avec un meilleur éclairage.', 422,
                    { code: 'LIVENESS_FAILED' });
            }

            // Extract before publishing the dossier so approval cannot race an async write.
            const embedding = await this._extractSelfie(selfiePath).catch(err => {
                logger.error('Face embedding unavailable', { error: err.message });
                return null;
            });
            if (!embedding) {
                await discard(req.file);
                return ResponseUtil.error(res, 'Impossible de lire le visage. Reprenez la photo.', 422);
            }
            const queued = await this.db.transaction(async trx => {
                await trx('users').where({ id: userId }).forUpdate().first();
                const current = await trx('identity_verifications').where({ user_id: userId })
                    .orderBy('created_at', 'desc').first();
                if (current?.id !== (existing || prior)?.id || !['pending', 'verified'].includes(current.status)
                    || (existing && (current.selfie_url || current.id_card_front_url !== existing.id_card_front_url))) return false;
                const data = {
                    id_card_front_url: existing?.id_card_front_url || prior?.id_card_front_url,
                    id_card_back_url: existing?.id_card_back_url || prior?.id_card_back_url,
                    selfie_url: selfiePath, status: 'pending_review',
                    face_match_score: match?.faceMatchScore ?? null,
                    liveness_score: match?.livenessScore ?? null,
                    antispoof_score: match?.livenessScore ?? null,
                    ai_score: match?.faceMatchScore ?? null,
                    rejection_reason: match?.rejectionReason || null,
                    ai_raw_result: match ? JSON.stringify(match) : null,
                    processed_at: new Date(), updated_at: new Date(),
                };
                const records = trx('identity_verifications');
                const [review] = existing
                    ? await records.where({ id: existing.id }).update(data).returning('id')
                    : await records.insert({ ...data, user_id: userId }).returning('id');
                await stageFace(trx, userId, review.id, embedding);
                await trx('users').where({ id: userId }).update({
                    portrait_photo_url: selfiePath, verification_status: 'pending', identity_status: 'pending',
                });
                return true;
            });
            if (!queued) {
                await discard(req.file);
                return ResponseUtil.conflict(res, 'Le dossier a changé. Actualisez votre profil.');
            }
            ResponseUtil.success(res, {
                success: true,
                faceMatchScore: match?.faceMatchScore ?? null,
            }, 'Face uploaded successfully. Pending verification.');

        } catch (error) {
            logger.error('Upload Face error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to upload face');
        }
    };

    _extractSelfie = async (selfiePath) => {
        const form = new FormData();
        form.append('image', await fitForAi(await readDocument(selfiePath)), { filename: 'selfie.jpg', contentType: 'image/jpeg' });

        const aiRes = await postToAi('/check-liveness', form, {
            timeout: 15000,
        });

        return aiRes.data?.embedding;
    };

    // SUBMIT VIDEO — Full pipeline: CIN + liveness video
    // The AI call runs async; client polls /status
    submitVideo = async (req, res) => {
        try {
            logger.info(`[Verification] POST /submit-video - User: ${req.user.userId}`);
            const userId = req.user.userId;
            // The role sets the approval threshold: it comes from the DB, never from the client
            const account = await this.db('users').where({ id: userId }).first('role');
            const role = account?.role === 'driver' ? 'driver' : 'passenger';

            if (!req.files || !req.files.cin_recto) {
                return ResponseUtil.error(res, 'CIN recto required', 400);
            }
            if (!req.files.liveness_video) {
                return ResponseUtil.error(res, 'Liveness video required', 400);
            }
            if (!req.files.cin_verso) {
                return ResponseUtil.error(res, 'CIN verso (back side) required', 400);
            }

            await sealUploads([req.files.cin_recto[0], req.files.cin_verso[0], req.files.liveness_video[0]]);
            const cinRectoPath = documentRef(req.files.cin_recto[0]);
            const cinVersoPath = documentRef(req.files.cin_verso[0]);
            const videoPath = documentRef(req.files.liveness_video[0]);

            // Serialize admission per user. Rejections, errors and resets all count.
            const submission = await this.db.transaction(async trx => {
                const owner = await trx('users').where({ id: userId }).forUpdate().first();
                const history = () => trx('identity_verifications').where({ user_id: userId });
                if (await history().whereIn('status', ['processing', 'pending_review']).first('id')) return null;
                const recent = await history().whereRaw(
                    "COALESCE(video_submitted_at, created_at) >= now() - interval '24 hours'"
                ).where(q => q.whereNotNull('video_submitted_at').orWhereNotNull('video_url')
                    .orWhereIn('status', ['rejected', 'reset'])).count('* as total').first();
                const previouslyVerified = Boolean(owner?.first_verified_at) || owner?.identity_status === 'verified';
                const manual = previouslyVerified || Number(recent.total) >= 5;
                // An unused /start draft is not a failed verification attempt.
                await history().where({ status: 'pending' }).update({ status: 'superseded' });
                const [row] = await trx('identity_verifications').insert({
                    user_id: userId, role, status: 'processing',
                    id_card_front_url: cinRectoPath, id_card_back_url: cinVersoPath,
                    video_url: videoPath, video_submitted_at: trx.fn.now(),
                }).returning('id');
                await trx('users').where({ id: userId }).update({
                    identity_status: 'pending', verification_status: null,
                    identity_card_front_url: cinRectoPath, identity_card_back_url: cinVersoPath,
                    portrait_photo_url: null,
                    ...(owner?.identity_status === 'verified'
                        ? { first_verified_at: trx.raw('COALESCE(first_verified_at, ?)', [owner.identity_verified_at || new Date()]) }
                        : {}),
                });
                return { verificationId: row.id, manual };
            });
            if (!submission) {
                await Promise.all(Object.values(req.files).flat().map(discard));
                return ResponseUtil.error(res, 'Vérification déjà en cours', 400);
            }
            const { verificationId, manual } = submission;
            // Respond immediately; AI runs async
            ResponseUtil.success(res, { verificationId }, 'Vérification en cours');

            // Fire-and-forget AI pipeline
            this._runAIPipeline(verificationId, userId, role, cinRectoPath, cinVersoPath, videoPath, manual)
                .catch(err => {
                    logger.error(`[Verification] AI pipeline error for ${verificationId}`, { error: err.message });
                    this.db.transaction(async trx => {
                        await trx('users').where({ id: userId }).forUpdate().first();
                        const changed = await trx('identity_verifications')
                            .where({ id: verificationId, status: 'processing' })
                            .update({ status: manual ? 'pending_review' : 'error', updated_at: new Date() });
                        if (changed) await trx('users').where({ id: userId }).update(manual
                            ? { identity_status: 'pending', verification_status: 'pending' }
                            : { identity_status: 'unverified', verification_status: null });
                    }).catch(e => logger.error('Verification state update failed', { error: e.message }));
                });

        } catch (error) {
            logger.error('Submit video error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to submit verification');
        }
    };

    // AI PIPELINE (async, runs after response sent)
    _runAIPipeline = async (verificationId, userId, role, cinRectoPath, cinVersoPath, videoPath, manual) => {
        try {
            const form = new FormData();
            const isMov = videoPath.endsWith('.mov');
            if (!manual) form.append('cin_recto', await fitForAi(await readDocument(cinRectoPath)), { filename: 'cin_recto.jpg', contentType: 'image/jpeg' });
            form.append('liveness_video', await readDocument(videoPath), {
                filename: isMov ? 'liveness.mov' : 'liveness.mp4',
                contentType: isMov ? 'video/quicktime' : 'video/mp4',
            });
            if (!manual && cinVersoPath) {
                form.append('cin_verso', await fitForAi(await readDocument(cinVersoPath)), { filename: 'cin_verso.jpg', contentType: 'image/jpeg' });
            }
            if (!manual) form.append('role', role);

            const response = await postToAi(manual ? '/extract-video-face' : '/verify-full', form, {
                timeout: 90000, // 90s — video processing
                maxContentLength: Infinity,
                maxBodyLength: Infinity,
            });
            const { embedding, ...ai } = response.data;

            const thresholds = SCORE_THRESHOLDS[role] || SCORE_THRESHOLDS.passenger;

            // Hard fail
            let newStatus;
            let rejectionReason = ai.rejection_reason || null;

            if (manual) {
                newStatus = 'pending_review';
            } else if (ai.hard_fail) {
                newStatus = 'rejected';
            } else if (ai.global_score >= thresholds.approve) {
                newStatus = 'verified';
            } else if (ai.global_score >= thresholds.manual_review) {
                newStatus = 'pending_review'; // admin manual review
            } else {
                newStatus = 'rejected';
                rejectionReason = rejectionReason || 'Score de confiance insuffisant';
            }

            let userIdentityStatus =
                newStatus === 'verified' ? 'verified' :
                newStatus === 'pending_review' ? 'pending' :
                'rejected';

            const applied = await this.db.transaction(async trx => {
                const owner = await trx('users').where({ id: userId }).forUpdate().first();
                if (newStatus === 'verified' && (
                    owner?.first_verified_at
                    || owner?.identity_status === 'verified'
                    || (owner?.role === 'driver' && ai.global_score < SCORE_THRESHOLDS.driver.approve)
                )) {
                    newStatus = 'pending_review';
                    userIdentityStatus = 'pending';
                }
                const current = await trx('identity_verifications').where({ id: verificationId }).forUpdate().first();
                if (current?.status !== 'processing') return false;
                await stageFace(trx, userId, verificationId, embedding);
                if (newStatus !== 'pending_review') await decideFace(trx, userId, verificationId, newStatus === 'verified');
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

                const now = new Date();
                await trx('users')
                    .where({ id: userId })
                    .update({
                        identity_status: userIdentityStatus,
                        verification_status: newStatus === 'verified' ? 'approved' : userIdentityStatus,
                        identity_rejection_reason: rejectionReason,
                        ...(newStatus === 'verified' ? {
                            identity_verified_at: now,
                            first_verified_at: trx.raw('COALESCE(first_verified_at, ?)', [now]),
                        } : {}),
                    });
                return true;
            });
            if (!applied) return;

            // Tell the user about the decision (push + in-app)
            try {
                if (newStatus === 'verified') {
                    await NotificationService.dispatch(this.db, {
                        userId,
                        type: 'identity_verified',
                        title: 'Identité vérifiée',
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

                    // Audit trail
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

                    // Alert every admin
                    const admins = await this.db('users').where({ role: 'admin' }).select('id');
                    await NotificationService.dispatchBulk(
                        this.db,
                        admins.map(a => ({
                            userId: a.id,
                            type: 'system',
                            title: 'Fraude KYC détectée',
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
                // The decision stands even if the notification fails
                logger.error(`[Verification] Notification dispatch failed for ${verificationId}`, { error: notifErr.message });
            }

            logger.info('[Verification] decision', {
                verificationId,
                userId,
                role,
                status: newStatus,
                scores: { face: ai.face_score, liveness: ai.liveness_score, antispoof: ai.antispoof_score, global: ai.global_score },
                reason: rejectionReason,
            });
        } catch (err) {
            logger.error(`[Verification] AI call failed`, { error: err.message });
            throw err;
        }
    };

    // STATUS — Polled by mobile client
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
                if (verif && ['pending_review', 'processing'].includes(verif.status)) nextStep = null;
                else if (!verif || !verif.id_card_front_url) nextStep = 'id_card';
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
            logger.error('Get status error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to get status');
        }
    };

    // DETECT FACE — Live camera guidance (existing, unchanged)
    detectFace = async (req, res) => {
        try {
            if (!req.file) return ResponseUtil.error(res, 'Image required', 400);

            try {
                const response = await postFrame('/detect-face', req.file.path, 5000);
                return ResponseUtil.success(res, response.data, 'Face detection result');
            } catch (aiError) {
                logger.error('AI Service Error (Detect)', { error: aiError.message });
                return ResponseUtil.error(res, 'Face analysis service unreachable', 503);
            }
        } catch (error) {
            logger.error('Detect face error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to detect face');
        } finally {
            await discard(req.file);
        }
    };

    // LEGACY: Submit selfie (Phase 1 flow — kept for backward compat)
    submitSelfie = async (req, res) => {
        try {
            const userId = req.user.userId;
            if (!req.file) return ResponseUtil.error(res, 'Selfie image required', 400);

            const verification = await this.db('identity_verifications')
                .where({ user_id: userId, status: 'pending' })
                .orderBy('created_at', 'desc')
                .first();

            if (!verification?.id_card_front_url) {
                await discard(req.file);
                return verification
                    ? ResponseUtil.error(res, 'ID card not uploaded yet', 400)
                    : ResponseUtil.error(res, 'No pending verification found', 404);
            }

            await sealUploads([req.file]);
            const selfiePath = documentRef(req.file);

            const form = new FormData();
            form.append('id_card_image', await fitForAi(await readDocument(verification.id_card_front_url)), { filename: 'id.jpg', contentType: 'image/jpeg' });
            form.append('selfie_image', await fitForAi(await readDocument(selfiePath)), { filename: 'selfie.jpg', contentType: 'image/jpeg' });

            let aiResult;
            try {
                const response = await postToAi('/verify-face', form, { timeout: 20000 });
                aiResult = response.data;
            } catch (aiError) {
                await discard(req.file);
                logger.error('AI Service Error', { error: aiError.message });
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
            logger.error('Submit selfie error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to submit selfie');
        }
    };

    // VALIDATE CARD FRAME — Real-time ID card detection
    validateCardFrame = async (req, res) => {
        try {
            if (!req.file) {
                logger.error('[validateCardFrame] No file in request!');
                return ResponseUtil.error(res, 'Image required', 400);
            }

            try {
                const response = await postFrame('/validate-card-frame', req.file.path, 5000);
                return ResponseUtil.success(res, response.data, 'Card validation result');
            } catch (aiError) {
                logger.error('[validateCardFrame] AI Service Error', { error: aiError.message });
                return ResponseUtil.error(res, 'Card validation service unreachable', 503);
            }
        } catch (error) {
            logger.error('[validateCardFrame] Unexpected error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to validate card frame');
        } finally {
            await discard(req.file);
        }
    };

    // CHECK LIVENESS — Real-time face liveness + antispoof
    checkLiveness = async (req, res) => {
        try {
            if (!req.file) return ResponseUtil.error(res, 'Image required', 400);

            try {
                const response = await postFrame('/check-liveness', req.file.path, 8000);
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
                    logger.error('[Liveness] frame match failed (non-blocking)', { error: matchErr.message });
                }

                logger.info(`[Liveness] user=${req.user?.userId} live=${data.live} score=${data.score} face=${data.face_detected} fas=${data.details?.fas_prob} matchRaw=${matchRaw === null ? '-' : matchRaw.toFixed(3)}`);
                return ResponseUtil.success(res, {
                    live: data.live,
                    score: data.score,
                    faceDetected: data.face_detected,
                    matchRaw,
                    matchScore: matchScore === null ? null : Math.round(matchScore * 1000) / 1000,
                }, 'Liveness check result');
            } catch (aiError) {
                logger.error('AI Service Error (Liveness)', { error: aiError.message });

                // Mock only when explicitly enabled — a dead AI service must not
                // silently pass the liveness check (see KYC mock bypass removal)
                if (process.env.MOCK_AI === 'true' && process.env.NODE_ENV !== 'production') {
                    logger.warn('[checkLiveness] Development fallback used!');
                    return ResponseUtil.success(res, {
                        live: true,
                        score: 0.98,
                        faceDetected: true,
                    }, 'Liveness check result (MOCK)');
                }

                return ResponseUtil.error(res, 'Liveness service unreachable', 503);
            }
        } catch (error) {
            logger.error('Check liveness error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to check liveness');
        } finally {
            await discard(req.file);
        }
    };

    // RESET — Allow rejected users to restart verification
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
                // A concurrent submission may have already moved back to pending.
                const reset = await trx('users').where({ id: userId, identity_status: 'rejected' }).update({
                    identity_status: 'unverified',
                    identity_rejection_reason: null,
                    verification_status: null,
                    updated_at: new Date(),
                });

                if (!reset) return;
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

                await trx('face_embeddings').where({ user_id: userId }).whereNot('source', 'selfie').del();
            });

            ResponseUtil.success(res, { success: true }, 'Vérification réinitialisée');
        } catch (error) {
            logger.error('Reset verification error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to reset verification');
        }
    };

    // ADMIN: Manual review queue & decisions
    adminApprove = async (req, res) => {
        try {
            const { id } = req.params;
            const found = await this.db.transaction(async trx => {
                const ve = await trx('identity_verifications').where({ id }).first();
                if (!ve) return null;
                await trx('users').where({ id: ve.user_id }).forUpdate().first();
                const current = await trx('identity_verifications').where({ user_id: ve.user_id })
                    .orderBy('created_at', 'desc').first();
                if (current.id !== id || !['pending_review', 'pending'].includes(current.status)
                    || (!current.selfie_url && !current.video_url && current.status !== 'pending_review')) return null;
                await decideFace(trx, ve.user_id, id, true);
                await trx('identity_verifications').where({ id }).update({
                    status: 'verified',
                    reviewed_at: new Date(),
                    reviewed_by: req.user.userId
                });

                const now = new Date();
                await trx('users').where({ id: ve.user_id }).update({
                    identity_status: 'verified', verification_status: 'approved', is_verified: true,
                    identity_verified_at: now,
                    first_verified_at: trx.raw('COALESCE(first_verified_at, ?)', [now]),
                });
                return ve;
            });
            if (!found) return ResponseUtil.notFound(res, 'Verification not found');
            ResponseUtil.success(res, { success: true }, 'Approved');
        } catch (error) {
            logger.error('Admin approve verification error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to approve verification');
        }
    };

    adminReject = async (req, res) => {
        try {
            const { id } = req.params;
            const { reason } = req.body;
            const found = await this.db.transaction(async trx => {
                const ve = await trx('identity_verifications').where({ id }).first();
                if (!ve) return null;
                await trx('users').where({ id: ve.user_id }).forUpdate().first();
                const current = await trx('identity_verifications').where({ user_id: ve.user_id })
                    .orderBy('created_at', 'desc').first();
                if (current.id !== id || !['pending_review', 'pending'].includes(current.status)
                    || (!current.selfie_url && !current.video_url && current.status !== 'pending_review')) return null;
                await decideFace(trx, ve.user_id, id, false);
                await trx('identity_verifications').where({ id }).update({
                    status: 'rejected',
                    rejection_reason: reason,
                    reviewed_at: new Date(),
                    reviewed_by: req.user.userId
                });

                await trx('users').where({ id: ve.user_id }).update({
                    identity_status: 'rejected', verification_status: 'rejected',
                    identity_rejection_reason: reason
                });
                return ve;
            });
            if (!found) return ResponseUtil.notFound(res, 'Verification not found');
            ResponseUtil.success(res, { success: true }, 'Rejected');
        } catch (error) {
            logger.error('Admin reject verification error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to reject verification');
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
                    'u.phone',
                    this.db.raw('u.first_verified_at IS NOT NULL AS previously_verified')
                );
            ResponseUtil.success(res, queue, 'Manual review queue');
        } catch (error) {
            logger.error('Admin review queue error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to load review queue');
        }
    };
}

module.exports = VerificationController;
