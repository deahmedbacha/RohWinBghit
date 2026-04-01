/**
 * Users Controller
 */
const ResponseUtil = require('../utils/response.util');
const pickAllowedFields = require('../utils/pick-fields.util');
const NotificationService = require('../services/notification.service');

const PROFILE_UPDATE_FIELDS = [
    'first_name', 'last_name', 'phone', 'date_of_birth', 'gender', 'role',
    'wilaya_code', 'city', 'has_car', 'has_license_two_years'
];

class UsersController {
    constructor({ db, userModel }) {
        this.db = db;
        this.userModel = userModel;
    }

    updateProfile = async (req, res) => {
        try {
            // Map camelCase from validator to snake_case for model
            const mapped = {};
            if (req.body.firstName !== undefined) mapped.first_name = req.body.firstName;
            if (req.body.lastName !== undefined) mapped.last_name = req.body.lastName;
            if (req.body.phone !== undefined) mapped.phone = req.body.phone;
            if (req.body.dateOfBirth !== undefined) {
                const dob = req.body.dateOfBirth;
                // Si le format est DD/MM/YYYY, on convertit en YYYY-MM-DD
                if (dob && dob.includes('/')) {
                    const parts = dob.split('/');
                    if (parts.length === 3) {
                        mapped.date_of_birth = `${parts[2]}-${parts[1]}-${parts[0]}`;
                    } else {
                        mapped.date_of_birth = dob;
                    }
                } else {
                    mapped.date_of_birth = dob;
                }
            }
            if (req.body.gender !== undefined) mapped.gender = req.body.gender;
            if (req.body.role !== undefined) mapped.role = req.body.role;
            if (req.body.wilayaCode !== undefined) {
                mapped.wilaya_code = parseInt(req.body.wilayaCode, 10) || null;
            }
            if (req.body.hasCar !== undefined) mapped.has_car = req.body.hasCar;
            if (req.body.hasLicenseTwoYears !== undefined) mapped.has_license_two_years = req.body.hasLicenseTwoYears;

            const safeData = pickAllowedFields(mapped, PROFILE_UPDATE_FIELDS);
            console.log('Updating profile for user:', req.user.userId, 'Data:', safeData);
            const user = await this.userModel.update(req.user.userId, safeData);
            ResponseUtil.success(res, { user }, 'Profile updated successfully');
        } catch (error) {
            console.error('Update profile error:', error);
            ResponseUtil.error(res, 'Failed to update profile: ' + error.message);
        }
    };

    uploadAvatar = async (req, res) => {
        try {
            if (!req.file) {
                return ResponseUtil.badRequest(res, 'No file uploaded');
            }

            const avatarUrl = `/uploads/avatars/${req.file.filename}`;

            const user = await this.userModel.update(req.user.userId, {
                avatar_url: avatarUrl,
            });

            ResponseUtil.success(res, { user }, 'Avatar uploaded successfully');
        } catch (error) {
            console.error('Upload avatar error:', error);
            ResponseUtil.error(res, 'Failed to upload avatar: ' + error.message);
        }
    };

    changePassword = async (req, res) => {
        try {
            const { currentPassword, newPassword } = req.body;

            const rawUser = await this.db('users').where({ id: req.user.userId }).first();
            const isValid = await this.userModel.comparePassword(currentPassword, rawUser.password);

            if (!isValid) {
                return ResponseUtil.badRequest(res, 'Current password is incorrect');
            }

            await this.userModel.update(req.user.userId, { password: newPassword });
            ResponseUtil.success(res, null, 'Password changed successfully');
        } catch (error) {
            ResponseUtil.error(res, 'Failed to change password: ' + error.message);
        }
    };

    getNotifications = async (req, res) => {
        try {
            const { page = 1, limit = 30 } = req.query;
            const result = await NotificationService.getForUser(this.db, req.user.userId, {
                page: parseInt(page),
                limit: parseInt(limit),
            });
            ResponseUtil.success(res, result, 'Notifications retrieved');
        } catch (error) {
            console.error('Get notifications error:', error);
            ResponseUtil.error(res, 'Failed to get notifications');
        }
    };

    markNotificationRead = async (req, res) => {
        try {
            const notification = await NotificationService.markAsRead(this.db, req.params.id, req.user.userId);
            if (!notification) {
                return ResponseUtil.notFound(res, 'Notification not found');
            }
            ResponseUtil.success(res, notification, 'Notification marked as read');
        } catch (error) {
            ResponseUtil.error(res, 'Failed to mark notification as read');
        }
    };

    markAllNotificationsRead = async (req, res) => {
        try {
            const count = await NotificationService.markAllAsRead(this.db, req.user.userId);
            ResponseUtil.success(res, { markedCount: count }, 'All notifications marked as read');
        } catch (error) {
            ResponseUtil.error(res, 'Failed to mark all notifications as read');
        }
    };

    getUnreadCount = async (req, res) => {
        try {
            const count = await NotificationService.getUnreadCount(this.db, req.user.userId);
            ResponseUtil.success(res, { count }, 'Unread count retrieved');
        } catch (error) {
            ResponseUtil.error(res, 'Failed to get unread count');
        }
    };

    submitVerification = async (req, res) => {
        try {
            const { identityCardFrontUrl, identityCardBackUrl, licenseFrontUrl, licenseBackUrl } = req.body;

            const user = await this.userModel.update(req.user.userId, {
                identity_card_front_url: identityCardFrontUrl,
                identity_card_back_url: identityCardBackUrl,
                license_front_url: licenseFrontUrl,
                license_back_url: licenseBackUrl,
                verification_status: 'pending',
                updated_at: new Date(),
            });

            ResponseUtil.success(res, { user }, 'Verification documents submitted successfully');
        } catch (error) {
            console.error('Submit verification error:', error);
            ResponseUtil.error(res, 'Failed to submit verification: ' + error.message);
        }
    };

    uploadDocs = async (req, res) => {
        try {
            const urls = {};
            if (req.files['identity_front']) urls.identityCardFrontUrl = `/uploads/verifications/${req.files['identity_front'][0].filename}`;
            if (req.files['identity_back']) urls.identityCardBackUrl = `/uploads/verifications/${req.files['identity_back'][0].filename}`;
            if (req.files['license_front']) urls.licenseFrontUrl = `/uploads/verifications/${req.files['license_front'][0].filename}`;
            if (req.files['license_back']) urls.licenseBackUrl = `/uploads/verifications/${req.files['license_back'][0].filename}`;

            ResponseUtil.success(res, urls, 'Documents uploaded successfully');
        } catch (error) {
            console.error('Upload docs error:', error);
            ResponseUtil.error(res, 'Failed to upload documents: ' + error.message);
        }
    };

    uploadPassengerDocs = async (req, res) => {
        try {
            const files = req.files || {};
            const updates = {};

            if (files['identity_doc'] && files['identity_doc'][0])
                updates.identity_doc_url = `/uploads/verifications/${files['identity_doc'][0].filename}`;
            if (files['medical_cert'] && files['medical_cert'][0])
                updates.medical_cert_url = `/uploads/verifications/${files['medical_cert'][0].filename}`;
            if (files['portrait_photo'] && files['portrait_photo'][0])
                updates.portrait_photo_url = `/uploads/verifications/${files['portrait_photo'][0].filename}`;

            if (Object.keys(updates).length === 0) {
                return ResponseUtil.badRequest(res, 'No files uploaded. Make sure the file is PNG, JPG, or PDF (max 10 MB).');
            }

            // Set status to pending so admin can review
            updates.verification_status = 'pending';
            updates.updated_at = new Date();

            const user = await this.userModel.update(req.user.userId, updates);
            ResponseUtil.success(res, { user }, 'Documents submitted for verification');
        } catch (error) {
            console.error('Upload passenger docs error:', error);
            ResponseUtil.error(res, 'Failed to upload documents: ' + error.message);
        }
    };
}

module.exports = UsersController;
