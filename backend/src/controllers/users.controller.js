const path = require('path');
/**
 * Users Controller
 */
const ResponseUtil = require('../utils/response.util');
const { getPagination } = require('../utils/pagination.util');
const pickAllowedFields = require('../utils/pick-fields.util');
const NotificationService = require('../services/notification.service');
const JWTUtil = require('../utils/jwt.util');
const { computeMembership } = require('../utils/membership.util');
const otpService = require('../services/otp.service');
const logger = require('../config/logger');
const UserModel = require('../models/User.model');
const { sealUploads, documentRef, deleteDocuments, sendDocument } = require('../utils/protected-file.util');
const { revokeUserSessions, clearAccountCache } = require('../utils/session.util');
const { setRefreshCookie, clearRefreshCookie } = require('../utils/refresh-cookie.util');

// Never add 'role' or 'phone' here: both would let a user escalate or hijack an account
const PROFILE_UPDATE_FIELDS = [
    'first_name', 'last_name', 'date_of_birth', 'gender',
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
            if (req.body.bio !== undefined) mapped.bio = req.body.bio;
            if (req.body.city !== undefined) mapped.city = req.body.city;
            if (req.body.dateOfBirth !== undefined) {
                const DateUtil = require('../utils/date.util');
                mapped.date_of_birth = DateUtil.formatForDb(req.body.dateOfBirth);
            }
            if (req.body.gender !== undefined) mapped.gender = req.body.gender;
            if (req.body.wilayaCode !== undefined) {
                mapped.wilaya_code = parseInt(req.body.wilayaCode, 10) || null;
            }
            if (req.body.hasCar !== undefined) mapped.has_car = req.body.hasCar;
            if (req.body.hasLicenseTwoYears !== undefined) mapped.has_license_two_years = req.body.hasLicenseTwoYears;

            const safeData = pickAllowedFields(mapped, PROFILE_UPDATE_FIELDS);
            const user = await this.db.transaction(async trx => {
                const current = await trx('users').where({ id: req.user.userId }).forUpdate()
                    .first('identity_status', 'first_verified_at', 'first_name', 'last_name', 'date_of_birth',
                        trx.raw('date_of_birth::text AS birth_date'));
                if (['verified', 'pending'].includes(current.identity_status) || current.first_verified_at) {
                    // A client may echo the serialized PostgreSQL date from /me.
                    const originalDate = current.date_of_birth instanceof Date
                        ? current.date_of_birth.toISOString() : current.date_of_birth;
                    if (safeData.date_of_birth !== undefined && req.body.dateOfBirth !== originalDate
                        && safeData.date_of_birth !== current.birth_date) return null;
                    delete safeData.date_of_birth;
                    for (const key of ['first_name', 'last_name']) {
                        if (safeData[key] !== undefined && safeData[key] !== current[key]) return null;
                        delete safeData[key];
                    }
                }
                return this.userModel.update(req.user.userId, safeData, trx);
            });
            if (!user) {
                return ResponseUtil.forbidden(res, 'Le nom, le prénom et la date de naissance ne peuvent pas être modifiés pendant ou après la vérification de votre identité.');
            }
            ResponseUtil.success(res, { user }, 'Profile updated successfully');
        } catch (error) {
            logger.error('Update profile error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to update profile');
        }
    };

    /**
     * POST /users/become-driver
     * The only self-service role change: passenger → driver.
     */
    becomeDriver = async (req, res) => {
        try {
            const userId = req.user.userId;
            const updated = await this.db.transaction(async trx => {
                const current = await trx('users').where({ id: userId, role: 'passenger' }).forUpdate().first();
                if (!current) return false;
                const changes = { role: 'driver', updated_at: new Date() };
                if (current.identity_status === 'verified') {
                    changes.first_verified_at = trx.raw('COALESCE(first_verified_at, ?)', [current.identity_verified_at || new Date()]);
                    const dossier = await trx('identity_verifications').where({ user_id: userId, status: 'verified' })
                        .orderBy('created_at', 'desc').forUpdate().first();
                    const threshold = require('../utils/identity-thresholds').driver.approve;
                    if (!dossier?.reviewed_by && !(Number(dossier?.ai_score) >= threshold)) {
                        Object.assign(changes, {
                            identity_status: 'pending', verification_status: 'pending',
                            identity_verified_at: null, is_verified: false,
                        });
                        const review = { status: 'pending_review', role: 'driver', updated_at: new Date() };
                        if (dossier) await trx('identity_verifications').where({ id: dossier.id }).update(review);
                        else await trx('identity_verifications').insert({ ...review, user_id: userId });
                    }
                }
                return trx('users').where({ id: userId }).update(changes);
            });

            const user = await this.userModel.findById(userId);
            if (!user) return ResponseUtil.notFound(res, 'User not found');
            if (!updated && user.role !== 'driver') {
                return ResponseUtil.forbidden(res, 'Ce compte ne peut pas devenir conducteur.');
            }
            await clearAccountCache(userId);

            // The role is embedded in the access token — hand out a fresh one
            const accessToken = JWTUtil.generateAccessToken({ userId: user.id, email: user.email, role: user.role });
            return ResponseUtil.success(res, { user, accessToken }, 'Vous êtes maintenant conducteur');
        } catch (error) {
            logger.error('becomeDriver error', { error: error.message, stack: error.stack });
            return ResponseUtil.error(res, 'Échec du changement de rôle');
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
            logger.error('Upload avatar error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to upload avatar');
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

            const user = await this.userModel.update(req.user.userId, { password: newPassword });

            // Every other session dies; the caller continues on a fresh token pair
            await revokeUserSessions(this.db, req.user.userId);
            const tokens = JWTUtil.generateTokenPair(user);
            setRefreshCookie(res, tokens.refreshToken);

            ResponseUtil.success(res, tokens, 'Password changed successfully');
        } catch (error) {
            logger.error('Change password error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to change password');
        }
    };

    getNotifications = async (req, res) => {
        try {
            const { page, limit } = getPagination(req.query, { limit: 30 });
            const result = await NotificationService.getForUser(this.db, req.user.userId, { page, limit });
            ResponseUtil.success(res, result, 'Notifications retrieved');
        } catch (error) {
            logger.error('Get notifications error', { error: error.message, stack: error.stack });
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

    /**
     * Store uploaded documents encrypted and attach them to the CALLER's account.
     * References are built here — a client can never choose what they point to.
     * @returns {Promise<Object|null>} the updated user, null when nothing was sent
     */
    _saveDocuments = async (req, columnByField, extra = {}) => {
        const entries = Object.entries(columnByField)
            .map(([field, column]) => [column, req.files?.[field]?.[0]])
            .filter(([, file]) => file);
        if (entries.length === 0) return null;

        await sealUploads(entries.map(([, file]) => file));
        const previous = await this.db('users').where({ id: req.user.userId }).first(entries.map(([column]) => column));

        const updates = Object.fromEntries(entries.map(([column, file]) => [column, documentRef(file)]));
        const user = await this.userModel.update(req.user.userId, { ...updates, ...extra });

        // Remove the replaced versions, except files a KYC dossier still points to (evidence)
        const dossiers = await this.db('identity_verifications').where({ user_id: req.user.userId })
            .select('id_card_front_url', 'id_card_back_url', 'selfie_url');
        const kept = new Set(dossiers.flatMap((d) => Object.values(d)).filter(Boolean).map((ref) => path.basename(ref)));
        await deleteDocuments(Object.values(previous || {}).filter((ref) => ref && !kept.has(path.basename(ref))));
        return user;
    };

    /** POST /users/upload-docs — driver papers (ID + licence) */
    uploadDocs = async (req, res) => {
        try {
            const user = await this._saveDocuments(req, {
                identity_front: 'identity_card_front_url',
                identity_back: 'identity_card_back_url',
                license_front: 'license_front_url',
                license_back: 'license_back_url',
            });
            if (!user) return ResponseUtil.badRequest(res, 'No files uploaded');

            const urls = {};
            for (const [field, key] of [
                ['identity_front', 'identityCardFrontUrl'], ['identity_back', 'identityCardBackUrl'],
                ['license_front', 'licenseFrontUrl'], ['license_back', 'licenseBackUrl'],
            ]) {
                if (req.files?.[field]?.[0]) urls[key] = user[key];
            }
            ResponseUtil.success(res, urls, 'Documents uploaded successfully');
        } catch (error) {
            logger.error('Upload docs error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to upload documents');
        }
    };

    /**
     * POST /users/verification/submit — queue the driver papers for review.
     * Takes no URL from the client: only files stored by /users/upload-docs count.
     */
    submitVerification = async (req, res) => {
        try {
            const userId = req.user.userId;
            const row = await this.db('users').where({ id: userId })
                .first('identity_card_front_url', 'identity_card_back_url', 'license_front_url', 'license_back_url');
            if (!row || !Object.values(row).every(Boolean)) {
                return ResponseUtil.badRequest(res, 'Veuillez d\'abord envoyer tous vos documents.');
            }
            const user = await this.userModel.update(userId, { verification_status: 'pending' });
            return ResponseUtil.success(res, { user }, 'Verification documents submitted successfully');
        } catch (error) {
            logger.error('Submit verification error', { error: error.message, stack: error.stack });
            return ResponseUtil.error(res, 'Failed to submit verification');
        }
    };

    /** POST /users/upload-passenger-docs */
    uploadPassengerDocs = async (req, res) => {
        try {
            const user = await this._saveDocuments(req, {
                identity_doc: 'identity_doc_url',
                medical_cert: 'medical_cert_url',
                portrait_photo: 'portrait_photo_url',
            }, { verification_status: 'pending' }); // admin must review
            if (!user) {
                return ResponseUtil.badRequest(res, 'No files uploaded. Make sure the file is PNG, JPG, or PDF (max 10 MB).');
            }
            ResponseUtil.success(res, { user }, 'Documents submitted for verification');
        } catch (error) {
            logger.error('Upload passenger docs error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to upload documents');
        }
    };

    /** GET /users/me/documents/:document — the caller's own document, decrypted */
    getMyDocument = async (req, res) => {
        try {
            const column = UserModel.DOCUMENT_COLUMNS[req.params.document];
            if (!column) return ResponseUtil.notFound(res, 'Document non trouvé');

            const row = await this.db('users').where({ id: req.user.userId }).first(column);
            if (!row?.[column] || !(await sendDocument(res, row[column]))) {
                return ResponseUtil.notFound(res, 'Document non trouvé');
            }
        } catch (error) {
            logger.error('getMyDocument error', { error: error.message, stack: error.stack });
            return ResponseUtil.error(res, 'Échec de la récupération du document');
        }
    };

    // GET /users/me — full profile + derived stats + wallet summary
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
            logger.error('getMe error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to fetch profile');
        }
    };

    // GET /users/public/:id — public profile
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
            logger.error('getPublicProfile error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to fetch public profile');
        }
    };

    // GET /users/profile/stats — derived fields only
    getProfileStats = async (req, res) => {
        try {
            const stats = await this._buildProfileStats(req.user.userId);
            ResponseUtil.success(res, stats, 'Profile stats retrieved');
        } catch (error) {
            logger.error('getProfileStats error', { error: error.message, stack: error.stack });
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

    // PUT /users/preferences — notifications / language / theme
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
            logger.error('updatePreferences error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to update preferences');
        }
    };

    // POST /users/phone/request-change — sends OTP to new phone
    requestPhoneChange = async (req, res) => {
        try {
            const { newPhone } = req.body;

            const taken = await this.db('users').where({ phone: newPhone }).first();
            if (taken && taken.id !== req.user.userId) {
                return ResponseUtil.conflict(res, 'This phone number is already in use');
            }

            // The code itself is never logged nor returned
            const { expiresAt } = await otpService.issue(this.db, { phone: newPhone, role: req.user.role });
            if (process.env.NODE_ENV === 'production') {
                logger.error('Phone-change OTP generated but not delivered: no SMS provider is configured');
            }

            ResponseUtil.success(res, { expiresAt }, 'OTP sent to new phone');
        } catch (error) {
            logger.error('requestPhoneChange error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to send OTP');
        }
    };

    // POST /users/phone/confirm-change — validates OTP and updates phone
    confirmPhoneChange = async (req, res) => {
        try {
            const { newPhone, otp } = req.body;

            const { ok, expired } = await otpService.verify(this.db, { phone: newPhone, code: otp });
            if (!ok) {
                return ResponseUtil.unauthorized(res, expired ? 'OTP expired' : 'Invalid OTP');
            }

            const taken = await this.db('users').where({ phone: newPhone }).first();
            if (taken && taken.id !== req.user.userId) {
                return ResponseUtil.conflict(res, 'This phone number is already in use');
            }

            await this.db('users')
                .where({ id: req.user.userId })
                .update({ phone: newPhone, updated_at: new Date() });

            const user = await this.userModel.findById(req.user.userId);
            ResponseUtil.success(res, { user }, 'Phone number updated');
        } catch (error) {
            logger.error('confirmPhoneChange error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to update phone');
        }
    };

    // POST /auth/sessions/logout-all — invalidate all JWTs for user
    logoutAllDevices = async (req, res) => {
        try {
            const now = await revokeUserSessions(this.db, req.user.userId);
            clearRefreshCookie(res);

            // Also blacklist the caller's current token so the request's
            // next call (on the same token) is rejected without waiting
            // for the middleware's cache to expire.
            if (req.token) {
                try { await JWTUtil.blacklist(req.token); } catch (e) { /* ignore */ }
            }

            ResponseUtil.success(res, { loggedOutAt: now }, 'All sessions terminated');
        } catch (error) {
            logger.error('logoutAllDevices error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to log out all devices');
        }
    };

    // GET /users/referral — referral code + total rewards earned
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

            const rewarded = new Set(await this.db('wallet_transactions')
                .where({ wallet_id: wallet.id, type: 'referral_bonus' })
                .whereIn('reference_id', referrals.map(r => r.id)).pluck('reference_id'));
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
                    rewarded: rewarded.has(r.id),
                })),
            }, 'Referral info retrieved');
        } catch (error) {
            logger.error('getReferralInfo error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to fetch referral info');
        }
    };
}

module.exports = UsersController;
