const ResponseUtil = require('../utils/response.util');
const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');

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

            // ── Already verified? Block. ──
            const existing = await this.db('identity_verifications')
                .where({ user_id: userId })
                .whereIn('status', ['pending', 'pending_review', 'verified'])
                .first();

            if (existing && existing.status === 'verified') {
                return ResponseUtil.error(res, 'Identity already verified', 400);
            }

            let verificationId;
            if (existing && (existing.status === 'pending' || existing.status === 'pending_review')) {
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
    // UPLOAD ID — Store CIN recto/verso paths
    // ─────────────────────────────────────────────────────────────
    uploadId = async (req, res) => {
        try {
            const userId = req.user.userId;
            const { idNumber } = req.body;

            if (!req.files || !req.files.front || !req.files.back) {
                return ResponseUtil.error(res, 'Front and back ID images required', 400);
            }

            const frontPath = req.files.front[0].path;
            const backPath = req.files.back[0].path;

            const verification = await this.db('identity_verifications')
                .where({ user_id: userId, status: 'pending' })
                .orderBy('created_at', 'desc')
                .first();

            if (!verification) return ResponseUtil.error(res, 'No pending verification found', 404);

            await this.db('identity_verifications')
                .where({ id: verification.id })
                .update({
                    id_card_front_url: frontPath,
                    id_card_back_url: backPath,
                    id_card_number: idNumber || null,
                    updated_at: new Date()
                });

            ResponseUtil.success(res, { success: true }, 'ID uploaded successfully');
        } catch (error) {
            console.error('Upload ID error:', error);
            ResponseUtil.error(res, 'Failed to upload ID: ' + error.message);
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
            const { id } = req.params;

            let query = this.db('identity_verifications').where({ user_id: userId });
            if (id) {
                query = query.where({ id }).first();
            } else {
                // No specific ID — return latest
                query = query.orderBy('created_at', 'desc').first();
            }
            const verification = await query;

            const user = await this.db('users').where({ id: userId }).first();

            ResponseUtil.success(res, {
                status: verification?.status || 'none',
                verified: verification?.status === 'verified',
                confidence: verification?.ai_score || null,
                faceScore: verification?.face_match_score || null,
                livenessScore: verification?.liveness_score || null,
                antispoofScore: verification?.antispoof_score || null,
                identityStatus: user?.identity_status,
                rejectionReason: verification?.rejection_reason || user?.identity_rejection_reason,
                attemptCount: verification?.attempt_count || 0,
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
