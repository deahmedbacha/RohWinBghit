/**
 * Users Controller
 */
const crypto = require('crypto');
const ResponseUtil = require('../utils/response.util');
const pickAllowedFields = require('../utils/pick-fields.util');
const NotificationService = require('../services/notification.service');
const JWTUtil = require('../utils/jwt.util');
const { computeMembership } = require('../utils/membership.util');
const redis = require('../config/redis');

const PROFILE_UPDATE_FIELDS = [
    'first_name', 'last_name', 'phone', 'date_of_birth', 'gender', 'role',
    'wilaya_code', 'city', 'bio', 'has_car', 'has_license_two_years'
];

async function ensureWallet(db, userId) {
    let wallet = await db('wallets').where({ user_id: userId }).first();
    if (!wallet) {
        [wallet] = await db('wallets').insert({ user_id: userId }).returning('*');
    }
    return wallet;
}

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
            if (req.body.bio !== undefined) mapped.bio = req.body.bio;
            if (req.body.city !== undefined) mapped.city = req.body.city;
            if (req.body.dateOfBirth !== undefined) {
                const DateUtil = require('../utils/date.util');
                mapped.date_of_birth = DateUtil.formatForDb(req.body.dateOfBirth);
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

    // ─────────────────────────────────────────────────────────────────
    // GET /users/me — full profile + derived stats + wallet summary
    // ─────────────────────────────────────────────────────────────────
    getMe = async (req, res) => {
        try {
            const userId = req.user.userId;
            const user = await this.userModel.findById(userId);
            if (!user) return ResponseUtil.notFound(res, 'User not found');

            const [stats, wallet] = await Promise.all([
                this._buildProfileStats(userId),
                ensureWallet(this.db, userId)
            ]);

            ResponseUtil.success(res, {
                user: {
                    ...user,
                    ...stats,
                    wallet: {
                        balance: parseFloat(wallet.balance),
                        currency: wallet.currency,
                    },
                },
            }, 'Profile retrieved');
        } catch (error) {
            console.error('getMe error:', error);
            ResponseUtil.error(res, 'Failed to fetch profile');
        }
    };

    // ─────────────────────────────────────────────────────────────────
    // GET /users/public/:id — public profile
    // ─────────────────────────────────────────────────────────────────
    getPublicProfile = async (req, res) => {
        try {
            const targetUserId = req.params.id;
            const user = await this.userModel.findById(targetUserId);
            
            if (!user) return ResponseUtil.notFound(res, 'User not found');

            const [stats, tripsCountRow] = await Promise.all([
                this._buildProfileStats(targetUserId),
                this.db('trips')
                    .where({ driver_id: targetUserId })
                    .whereNot('status', 'cancelled')
                    .count('* as count')
                    .first(),
            ]);

            ResponseUtil.success(res, {
                user: {
                    id: user.id,
                    firstName: user.firstName,
                    lastName: user.lastName,
                    avatarUrl: user.avatarUrl,
                    bio: user.bio,
                    role: user.role,
                    city: user.city,
                    isVerified: user.isVerified,
                    joinedAt: user.createdAt,
                    // _buildProfileStats field names (was avgRating/totalRatings
                    // etc., which no longer exist → NaN on the profile screen)
                    avgRating: stats.ratingAvg,
                    totalRatings: stats.ratingCount,
                    totalBookingsAsPassenger: stats.completedBookingsCount,
                    totalTripsAsDriver: parseInt(tripsCountRow?.count || 0),
                }
            }, 'Public profile retrieved');
        } catch (error) {
            console.error('getPublicProfile error:', error);
            ResponseUtil.error(res, 'Failed to fetch public profile');
        }
    };

    // ─────────────────────────────────────────────────────────────────
    // GET /users/profile/stats — derived fields only
    // ─────────────────────────────────────────────────────────────────
    getProfileStats = async (req, res) => {
        try {
            const stats = await this._buildProfileStats(req.user.userId);
            ResponseUtil.success(res, stats, 'Profile stats retrieved');
        } catch (error) {
            console.error('getProfileStats error:', error);
            ResponseUtil.error(res, 'Failed to fetch profile stats');
        }
    };

    _buildProfileStats = async (userId) => {
        // Run all queries concurrently for better performance
        const [
            bookingsResult,
            ridesResult,
            ratingAgg,
            identityRow,
            walletRow,
            todayEarningsRow,
            vehicleCount,
            docsRows,
            acceptanceResult,
        ] = await Promise.all([
            this.db('bookings')
                .where({ passenger_id: userId, status: 'completed' })
                .count('* as count'),
            this.db('bookings')
                .join('trips', 'bookings.trip_id', 'trips.id')
                .where('trips.driver_id', userId)
                .where('bookings.status', 'completed')
                .count('* as count'),
            this.db('reviews')
                .where({ reviewee_id: userId })
                .select(
                    this.db.raw('COALESCE(AVG(rating), 0) as avg'),
                    this.db.raw('COUNT(*) as count')
                )
                .first(),
            this.db('users')
                .where({ id: userId })
                .first('identity_status', 'verification_status'),
            // Wallet balance
            this.db('wallets')
                .where({ user_id: userId })
                .first('balance'),
            // Today's earnings (net DA)
            this.db('earnings')
                .where('driver_id', userId)
                .whereRaw(`DATE(earned_at AT TIME ZONE 'Africa/Algiers') = (NOW() AT TIME ZONE 'Africa/Algiers')::date`)
                .select(this.db.raw('COALESCE(SUM(net_amount), 0)::int as net_centimes'))
                .first(),
            // Vehicles count
            this.db('vehicles')
                .where({ owner_id: userId, is_active: true })
                .count('* as count')
                .first(),
            // Verified documents
            this.db('vehicle_documents as vd')
                .join('vehicles as v', 'vd.vehicle_id', 'v.id')
                .where('v.owner_id', userId)
                .select('vd.status'),
            // Acceptance rate (trip bookings)
            this.db('bookings')
                .join('trips', 'bookings.trip_id', 'trips.id')
                .where('trips.driver_id', userId)
                .select(
                    this.db.raw('COUNT(*)::int as total'),
                    this.db.raw("COUNT(CASE WHEN bookings.status IN ('confirmed', 'completed') THEN 1 END)::int as accepted")
                )
                .first(),
        ]);

        const completedBookings = bookingsResult[0].count;
        const completedRides = ridesResult[0].count;

        const completedForMembership = parseInt(completedBookings) + parseInt(completedRides);
        const membership = computeMembership(completedForMembership);

        const identityStatus = identityRow?.identity_status || identityRow?.verification_status || null;

        // Driver-specific derived fields
        const walletBalance = parseFloat(walletRow?.balance || 0);
        const todayEarnings = Math.round(parseInt(todayEarningsRow?.net_centimes || 0, 10)) / 100;
        const vehiclesCount = parseInt(vehicleCount?.count || 0);
        const documentsTotal = docsRows.length;
        const documentsVerifiedCount = docsRows.filter(d => d.status === 'approved').length;
        const totalRequests = parseInt(acceptanceResult?.total || 0);
        const acceptedRequests = parseInt(acceptanceResult?.accepted || 0);
        const acceptanceRate = totalRequests > 0 ? Math.round((acceptedRequests / totalRequests) * 100) : 100;
        // Total earnings (all time)
        let totalEarningsRow;
        try {
            totalEarningsRow = await this.db('earnings')
                .where('driver_id', userId)
                .select(this.db.raw('COALESCE(SUM(net_amount), 0)::int as net_centimes'))
                .first();
        } catch { totalEarningsRow = { net_centimes: 0 }; }
        const totalEarnings = Math.round(parseInt(totalEarningsRow?.net_centimes || 0, 10)) / 100;

        return {
            ratingAvg: parseFloat(parseFloat(ratingAgg.avg).toFixed(2)),
            ratingCount: parseInt(ratingAgg.count),
            completedBookingsCount: parseInt(completedBookings),
            completedRidesCount: parseInt(completedRides),
            membershipLevel: membership.level,
            nextLevel: membership.next,
            tripsToNext: membership.tripsToNext,
            membershipProgress: membership.progress,
            hasVerifiedIdentity: identityStatus === 'verified',
            identityStatus,
            // Driver-specific
            walletBalance,
            todayEarnings,
            totalEarnings,
            vehiclesCount,
            documentsVerifiedCount,
            documentsTotal,
            acceptanceRate,
        };
    };

    // ─────────────────────────────────────────────────────────────────
    // PUT /users/preferences — notifications / language / theme
    // ─────────────────────────────────────────────────────────────────
    updatePreferences = async (req, res) => {
        try {
            const { notificationsEnabled, language, theme } = req.body;
            const updates = {};
            if (notificationsEnabled !== undefined) updates.notifications_enabled = !!notificationsEnabled;
            if (language !== undefined) updates.language = language;
            if (theme !== undefined) updates.theme = theme;

            if (Object.keys(updates).length === 0) {
                return ResponseUtil.badRequest(res, 'No preference provided');
            }

            updates.updated_at = new Date();
            await this.db('users').where({ id: req.user.userId }).update(updates);

            const user = await this.userModel.findById(req.user.userId);
            ResponseUtil.success(res, { user }, 'Preferences updated');
        } catch (error) {
            console.error('updatePreferences error:', error);
            ResponseUtil.error(res, 'Failed to update preferences');
        }
    };

    // ─────────────────────────────────────────────────────────────────
    // POST /users/phone/request-change — sends OTP to new phone
    // ─────────────────────────────────────────────────────────────────
    requestPhoneChange = async (req, res) => {
        try {
            const { newPhone } = req.body;

            const taken = await this.db('users').where({ phone: newPhone }).first();
            if (taken && taken.id !== req.user.userId) {
                return ResponseUtil.conflict(res, 'This phone number is already in use');
            }

            const otpCode = '000000';
            const otpHash = crypto.createHash('sha256').update(otpCode).digest('hex');
            const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

            await this.db('otp_verifications').where({ phone: newPhone }).del();
            await this.db('otp_verifications').insert({
                phone: newPhone,
                otp_hash: otpHash,
                role: req.user.role || 'passenger',
                expires_at: expiresAt,
            });

            console.log(`[SMS SIMULATION] Phone change → ${newPhone} | Code: ${otpCode}`);
            ResponseUtil.success(res, { expiresAt }, 'OTP sent to new phone');
        } catch (error) {
            console.error('requestPhoneChange error:', error);
            ResponseUtil.error(res, 'Failed to send OTP');
        }
    };

    // ─────────────────────────────────────────────────────────────────
    // POST /users/phone/confirm-change — validates OTP and updates phone
    // ─────────────────────────────────────────────────────────────────
    confirmPhoneChange = async (req, res) => {
        try {
            const { newPhone, otp } = req.body;

            const otpHash = crypto.createHash('sha256').update(otp).digest('hex');
            const entry = await this.db('otp_verifications')
                .where({ phone: newPhone, otp_hash: otpHash })
                .first();

            const bypass = process.env.NODE_ENV !== 'production' && otp.startsWith('000');
            if (!entry && !bypass) {
                return ResponseUtil.unauthorized(res, 'Invalid OTP');
            }
            if (entry && new Date(entry.expires_at) < new Date()) {
                return ResponseUtil.unauthorized(res, 'OTP expired');
            }

            const taken = await this.db('users').where({ phone: newPhone }).first();
            if (taken && taken.id !== req.user.userId) {
                return ResponseUtil.conflict(res, 'This phone number is already in use');
            }

            await this.db('users')
                .where({ id: req.user.userId })
                .update({ phone: newPhone, updated_at: new Date() });

            if (entry) await this.db('otp_verifications').where({ id: entry.id }).del();

            const user = await this.userModel.findById(req.user.userId);
            ResponseUtil.success(res, { user }, 'Phone number updated');
        } catch (error) {
            console.error('confirmPhoneChange error:', error);
            ResponseUtil.error(res, 'Failed to update phone');
        }
    };

    // ─────────────────────────────────────────────────────────────────
    // POST /auth/sessions/logout-all — invalidate all JWTs for user
    // ─────────────────────────────────────────────────────────────────
    logoutAllDevices = async (req, res) => {
        try {
            const userId = req.user.userId;
            const now = new Date();

            await this.db('users')
                .where({ id: userId })
                .update({ last_logout_all_at: now, updated_at: now });

            // Bust the logout-all cache immediately
            try {
                await redis.del(`user:logout_all:${userId}`);
            } catch (e) { /* best-effort */ }

            // Also blacklist the caller's current token so the request's
            // next call (on the same token) is rejected without waiting
            // for the middleware's cache to expire.
            if (req.token) {
                try { await JWTUtil.blacklist(req.token); } catch (e) { /* ignore */ }
            }

            ResponseUtil.success(res, { loggedOutAt: now }, 'All sessions terminated');
        } catch (error) {
            console.error('logoutAllDevices error:', error);
            ResponseUtil.error(res, 'Failed to log out all devices');
        }
    };

    // ─────────────────────────────────────────────────────────────────
    // GET /users/referral — referral code + total rewards earned
    // ─────────────────────────────────────────────────────────────────
    getReferralInfo = async (req, res) => {
        try {
            const userId = req.user.userId;

            const [user, wallet, referrals] = await Promise.all([
                this.db('users').where({ id: userId }).first('referral_code'),
                ensureWallet(this.db, userId),
                this.db('users')
                    .where({ referred_by: userId })
                    .select('id', 'first_name', 'last_name', 'created_at')
                    .orderBy('created_at', 'desc')
                    .limit(50)
            ]);

            const rewardsAgg = await this.db('wallet_transactions')
                .where({ wallet_id: wallet.id, type: 'referral_bonus' })
                .select(
                    this.db.raw('COALESCE(SUM(amount), 0) as total'),
                    this.db.raw('COUNT(*) as count'),
                )
                .first();

            const deepLinkBase = process.env.FRONTEND_URL || 'https://rohwinbghit.dz';
            const shareUrl = `${deepLinkBase}/r/${user?.referral_code || ''}`;

            ResponseUtil.success(res, {
                code: user?.referral_code || null,
                shareUrl,
                rewardsEarned: parseFloat(rewardsAgg.total),
                rewardsCount: parseInt(rewardsAgg.count),
                referrals: referrals.map(r => ({
                    id: r.id,
                    firstName: r.first_name,
                    lastName: r.last_name,
                    joinedAt: r.created_at,
                })),
            }, 'Referral info retrieved');
        } catch (error) {
            console.error('getReferralInfo error:', error);
            ResponseUtil.error(res, 'Failed to fetch referral info');
        }
    };
}

module.exports = UsersController;
