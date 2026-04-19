const ResponseUtil = require('../utils/response.util');
const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');
const NotificationService = require('../services/notification.service');

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8001';

// Role-based global score thresholds (mirror FastAPI thresholds)
const SCORE_THRESHOLDS = {
    driver:    { approve: 0.80, manual_review: 0.60 },
    passenger: { approve: 0.70, manual_review: 0.60 },
};

class VerificationController {
    constructor({ db, userModel }) {
        this.db = db;
        this.userModel = userModel;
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

            // Block if already pending
            const currentUser = await this.db('users').where({ id: userId }).first();
            if (currentUser && currentUser.identity_status === 'pending') {
                return ResponseUtil.error(res, 'Vérification déjà en attente', 400);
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

            await this.db('users')
                .where({ id: userId })
                .update({
                    identity_card_front_url: cinRectoPath,
                    identity_card_back_url: cinVersoPath,
                    verification_status: 'pending',
                    identity_status: 'pending'
                });

            // If you still want to track in identity_verifications:
            const existing = await this.db('identity_verifications')
                .where({ user_id: userId })
                .whereIn('status', ['pending', 'processing', 'rejected'])
                .first();

            if (existing) {
                await this.db('identity_verifications')
                    .where({ id: existing.id })
                    .update({
                        id_card_front_url: cinRectoPath,
                        id_card_back_url: cinVersoPath,
                        ...cardData,
                        status: 'pending',
                        updated_at: new Date()
                    });
            } else {
                 await this.db('identity_verifications')
                    .insert({
                        user_id: userId,
                        id_card_front_url: cinRectoPath,
                        id_card_back_url: cinVersoPath,
                        ...cardData,
                        status: 'pending',
                        attempt_count: 1,
                        updated_at: new Date(),
                        created_at: new Date()
                    });
            }

            ResponseUtil.success(res, { success: true }, 'CIN uploaded successfully, pending face capture');
        } catch (error) {
            console.error('Upload CIN error:', error);
            ResponseUtil.error(res, 'Failed to upload CIN: ' + error.message);
        }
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

            await this.db('users')
                .where({ id: userId })
                .update({
                    portrait_photo_url: selfiePath,
                    verification_status: 'pending',
                    identity_status: 'pending'
                });

            const existing = await this.db('identity_verifications')
                .where({ user_id: userId, status: 'pending' })
                .first();

            if (existing) {
                await this.db('identity_verifications')
                    .where({ id: existing.id })
                    .update({
                        selfie_url: selfiePath,
                        face_match_score: process.env.NODE_ENV !== 'production' ? 0.94 : null,
                        liveness_score: process.env.NODE_ENV !== 'production' ? 0.97 : null,
                        ai_score: process.env.NODE_ENV !== 'production' ? 0.95 : null,
                        updated_at: new Date()
                    });
            }

            // Extract and store face embedding via AI service
            try {
                const form = new FormData();
                form.append('image', fs.createReadStream(selfiePath));

                const aiRes = await axios.post(`${AI_SERVICE_URL}/check-liveness`, form, {
                    headers: {
                        ...form.getHeaders(),
                        'X-Internal-Secret': process.env.AI_INTERNAL_SECRET || '',
                    },
                    timeout: 10000,
                });

                if (aiRes.data && aiRes.data.embedding) {
                    const embeddingFloat32 = new Float32Array(aiRes.data.embedding);
                    const embeddingBuffer = Buffer.from(embeddingFloat32.buffer);

                    // Delete old embeddings, insert new
                    await this.db('face_embeddings').where({ user_id: userId }).del();
                    await this.db('face_embeddings').insert({
                        user_id: userId,
                        embedding: embeddingBuffer,
                        source: 'selfie',
                        quality_score: aiRes.data.score || null,
                    });
                }
            } catch (embErr) {
                // Non-blocking: embedding storage failure shouldn't break the upload
                console.error('Face embedding extraction failed (non-blocking):', embErr.message);
            }

            ResponseUtil.success(res, { success: true }, 'Face uploaded successfully. Pending verification.');
        } catch (error) {
            console.error('Upload Face error:', error);
            ResponseUtil.error(res, 'Failed to upload face: ' + error.message);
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

            let ai;
            try {
                const response = await axios.post(`${AI_SERVICE_URL}/verify-full`, form, {
                    headers: {
                        ...form.getHeaders(),
                        'X-Internal-Secret': process.env.AI_INTERNAL_SECRET || '',
                    },
                    timeout: 90000, // 90s — video processing
                    maxContentLength: Infinity,
                    maxBodyLength: Infinity,
                });
                ai = response.data;
            } catch (aiCallErr) {
                if (process.env.NODE_ENV !== 'production' || process.env.MOCK_AI === 'true') {
                    console.warn(`[Verification] AI Service unreachable but using MOCK for ${verificationId}`);
                    ai = {
                        global_score: 0.95,
                        face_score: 0.98,
                        liveness_score: 0.96,
                        antispoof_score: 0.92,
                        hard_fail: false,
                        rejection_reason: null
                    };
                } else {
                    throw aiCallErr;
                }
            }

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

            // Normalize: admin sets 'approved' but mobile expects 'verified'
            const rawStatus = user?.verification_status || 'none';
            const normalizedStatus = rawStatus === 'approved' ? 'verified' : rawStatus;

            ResponseUtil.success(res, {
                status: normalizedStatus,
                verified: rawStatus === 'approved',
                identityStatus: normalizedStatus,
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
                
                // MOCK FOR DEVELOPMENT
                if (process.env.NODE_ENV !== 'production' || process.env.MOCK_AI === 'true') {
                    return ResponseUtil.success(res, {
                        face_detected: true,
                        faces_count: 1,
                        box: [100, 100, 200, 200]
                    }, 'Face detection result (MOCK)');
                }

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
                
                // MOCK FOR DEVELOPMENT: Keep development unblocked
                if (process.env.NODE_ENV !== 'production' || process.env.MOCK_AI === 'true') {
                    console.warn('[validateCardFrame] Development fallback used! Returning mock success.');
                    return ResponseUtil.success(res, { valid: true, confidence: 0.95, details: { edges: true, text: true, face: true } }, 'Card validation result (MOCK)');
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
                return ResponseUtil.success(res, {
                    live: data.live,
                    score: data.score,
                    faceDetected: data.face_detected,
                }, 'Liveness check result');
            } catch (aiError) {
                fs.unlink(framePath, () => {});
                console.error('AI Service Error (Liveness):', aiError.message);

                // MOCK FOR DEVELOPMENT
                if (process.env.NODE_ENV !== 'production' || process.env.MOCK_AI === 'true') {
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
