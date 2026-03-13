const ResponseUtil = require('../utils/response.util');
const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8001';

class VerificationController {
    constructor({ db, userModel }) {
        this.db = db;
        this.userModel = userModel;
    }

    startVerification = async (req, res) => {
        try {
            const userId = req.user?.userId;
            if (!userId) {
                return ResponseUtil.unauthorized(res, 'User identity not found in token');
            }

            // Check if already pending or verified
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

    uploadId = async (req, res) => {
        try {
            const userId = req.user.userId;
            const { idNumber } = req.body;
            console.log('--- [DEBUG uploadId] ---');
            console.log('UserId:', userId);
            console.log('idNumber:', idNumber);
            console.log('Files:', req.files ? Object.keys(req.files) : 'null');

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
                    id_card_number: idNumber,
                    updated_at: new Date()
                });

            ResponseUtil.success(res, { success: true }, 'ID uploaded successfully');
        } catch (error) {
            console.error('CRASH Upload ID error:', error);
            ResponseUtil.error(res, 'Failed to upload ID: ' + error.message);
        }
    };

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

                // Cleanup temp frame immediately to save disk (called every second)
                fs.unlink(framePath, (err) => {
                    if (err) console.error('Failed to clear temp frame:', err);
                });

                return ResponseUtil.success(res, response.data, 'Face detection result');
            } catch (aiError) {
                // Cleanup temp frame
                fs.unlink(framePath, () => { });
                console.error('AI Service Error (Detect):', aiError.message);
                return ResponseUtil.error(res, 'Face analysis service unreachable', 503);
            }
        } catch (error) {
            console.error('Detect face error:', error);
            ResponseUtil.error(res, 'Failed to detect face');
        }
    };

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

            // Call Python AI Service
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
                        status: status,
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

    getStatus = async (req, res) => {
        try {
            const user = await this.db('users').where({ id: req.user.userId }).first();

            const verification = await this.db('identity_verifications')
                .where({ user_id: req.user.userId })
                .orderBy('created_at', 'desc')
                .first();

            ResponseUtil.success(res, {
                identityStatus: user.identity_status,
                rejectionReason: user.identity_rejection_reason,
                attemptCount: verification ? verification.attempt_count : 0
            });
        } catch (error) {
            console.error('Get status error:', error);
            ResponseUtil.error(res, 'Failed to get status');
        }
    };

    // Admin helpers (Simulated Webhooks)
    adminApprove = async (req, res) => {
        try {
            const { id } = req.params; // verification ID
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
            const { id } = req.params; // verification ID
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
}

module.exports = VerificationController;
