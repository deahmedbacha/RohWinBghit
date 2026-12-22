/**
 * Auth Controller
 */
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const ResponseUtil = require('../utils/response.util');
const JWTUtil = require('../utils/jwt.util');
const emailService = require('../services/email.service');
const otpService = require('../services/otp.service');
const logger = require('../config/logger');
const { isTokenPreLogoutAll, isAccountActive, revokeUserSessions } = require('../utils/session.util');
const { setRefreshCookie, clearRefreshCookie, readRefreshToken } = require('../utils/refresh-cookie.util');

const RESET_TOKEN_EXPIRY_MINUTES = 60; // 1 hour
const REFERRAL_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const REFERRAL_LEN = 8;
const REFERRAL_BONUS_DZD = 200;

function genReferralCode() {
    const bytes = crypto.randomBytes(REFERRAL_LEN);
    let out = '';
    for (let i = 0; i < REFERRAL_LEN; i++) {
        out += REFERRAL_CHARS[bytes[i] % REFERRAL_CHARS.length];
    }
    return out;
}

class AuthController {
    constructor({ userModel, db }) {
        this.userModel = userModel;
        this.db = db;
        this.emailService = emailService;
    }

    /** Issue a token pair and mirror the refresh token in the web cookie. */
    _issueTokens(res, user) {
        const tokens = JWTUtil.generateTokenPair(user);
        setRefreshCookie(res, tokens.refreshToken);
        return tokens;
    }

    register = async (req, res) => {
        try {
            const { firstName, lastName, email, phone, password, role } = req.body;

            const existingUser = await this.userModel.findByEmail(email);
            if (existingUser) {
                return ResponseUtil.conflict(res, 'User with this email already exists');
            }

            const user = await this.userModel.create({
                firstName, lastName, email, phone, password,
                role: role || 'passenger',
            });

            // Generate a unique referral_code and provision a wallet
            let referralCode = null;
            for (let attempt = 0; attempt < 10; attempt++) {
                const candidate = genReferralCode();
                const exists = await this.db('users').where({ referral_code: candidate }).first('id');
                if (!exists) { referralCode = candidate; break; }
            }
            if (referralCode) {
                await this.db('users').where({ id: user.id }).update({ referral_code: referralCode });
                user.referralCode = referralCode;
            }
            await this.db('wallets').insert({ user_id: user.id }).onConflict('user_id').ignore();

            const tokens = this._issueTokens(res, user);
            ResponseUtil.created(res, { user, ...tokens }, 'Registration successful');
        } catch (error) {
            logger.error('Registration error', { error: error.message, stack: error.stack });
            if (error.code === '23505') {
                return ResponseUtil.conflict(res, 'User with this email or phone already exists');
            }
            ResponseUtil.error(res, 'Registration failed');
        }
    };

    login = async (req, res) => {
        try {
            const { email, password } = req.body;

            const user = await this.userModel.findByEmail(email);
            if (!user) {
                return ResponseUtil.unauthorized(res, 'Invalid email or password');
            }

            const isPasswordValid = await this.userModel.comparePassword(password, user.password);
            if (!isPasswordValid) {
                return ResponseUtil.unauthorized(res, 'Invalid email or password');
            }
            if (!isAccountActive(user)) {
                return ResponseUtil.forbidden(res, 'Compte suspendu. Contactez le support.');
            }

            await this.userModel.updateLastLogin(user.id);

            const sanitizedUser = this.userModel.sanitize(user);
            const tokens = this._issueTokens(res, sanitizedUser);
            ResponseUtil.success(res, { user: sanitizedUser, ...tokens }, 'Login successful');
        } catch (error) {
            logger.error('Login error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Login failed');
        }
    };

    /**
     * POST /auth/refresh
     * Rotates the refresh token: each one can be exchanged exactly once.
     */
    refresh = async (req, res) => {
        const refreshToken = readRefreshToken(req);
        const reject = (message) => {
            clearRefreshCookie(res);
            return ResponseUtil.unauthorized(res, message);
        };

        try {
            if (!refreshToken) return reject('Refresh token is required');

            let decoded;
            try {
                decoded = JWTUtil.verifyRefreshToken(refreshToken);
            } catch {
                return reject('Invalid refresh token');
            }

            // Outage ≠ revoked: do not make clients drop a valid session
            if (!JWTUtil.isRevocationAvailable()) {
                return ResponseUtil.error(res, 'Authentication temporarily unavailable', 503);
            }
            if (await JWTUtil.isBlacklisted(refreshToken)) return reject('Refresh token has been revoked');
            if (await isTokenPreLogoutAll(decoded.userId, decoded.iat, decoded.ims)) {
                return reject('Session revoked — please log in again');
            }

            const user = await this.db('users').where({ id: decoded.userId }).first();
            if (!isAccountActive(user)) return reject('Account disabled');

            // Atomic: two concurrent refreshes with the same token cannot both win
            if (!(await JWTUtil.consume(refreshToken))) return reject('Refresh token has been revoked');

            const tokens = this._issueTokens(res, user);
            return ResponseUtil.success(res, tokens, 'Token refreshed successfully');
        } catch (error) {
            logger.error('Token refresh error', { error: error.message, stack: error.stack });
            return ResponseUtil.error(res, 'Authentication temporarily unavailable', 503);
        }
    };

    me = async (req, res) => {
        try {
            const user = await this.userModel.findById(req.user.userId);
            if (!user) {
                return ResponseUtil.notFound(res, 'User not found');
            }
            ResponseUtil.success(res, { user }, 'User profile retrieved');
        } catch (error) {
            logger.error('Get profile error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to get profile');
        }
    };

    /**
     * POST /auth/forgot-password
     * Generates a hashed reset token, stores it in the DB, and sends the reset link via email.
     * Always returns success to prevent email enumeration attacks.
     */
    forgotPassword = async (req, res) => {
        try {
            const { email } = req.body;

            // Always return success to prevent email enumeration
            const user = await this.userModel.findByEmail(email);
            if (!user) {
                return ResponseUtil.success(res, null, 'If the email exists, a password reset link has been sent');
            }

            // Generate token: raw token → sent to user, hash → stored in DB
            const rawToken = crypto.randomBytes(32).toString('hex');
            const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
            const expiresAt = new Date(Date.now() + RESET_TOKEN_EXPIRY_MINUTES * 60 * 1000);

            await this.db('users')
                .where({ id: user.id })
                .update({
                    reset_token_hash: tokenHash,
                    reset_token_expires_at: expiresAt,
                    updated_at: new Date(),
                });

            // Build reset URL
            const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
            const resetUrl = `${frontendUrl}/reset-password?token=${rawToken}&email=${encodeURIComponent(email)}`;

            // Send email (logs in dev, sends via SendGrid/SES in prod)
            // Not awaited: the response time must not reveal whether the account exists
            this.emailService.send(email, 'passwordReset', {
                resetUrl,
                expiresIn: `${RESET_TOKEN_EXPIRY_MINUTES} minutes`,
                userName: user.first_name || user.firstName || 'User',
            }).catch((err) => logger.error('Password reset email failed', { error: err.message }));

            ResponseUtil.success(res, null, 'If the email exists, a password reset link has been sent');
        } catch (error) {
            logger.error('Forgot password error', { error: error.message, stack: error.stack });
            // Still return success to prevent enumeration
            ResponseUtil.success(res, null, 'If the email exists, a password reset link has been sent');
        }
    };

    /**
     * POST /auth/reset-password
     * Validates the token hash against the DB, checks expiry, and updates the password.
     */
    resetPassword = async (req, res) => {
        try {
            const { token, email, newPassword } = req.body;

            if (!token || !email || !newPassword) {
                return ResponseUtil.badRequest(res, 'token, email, and newPassword are required');
            }

            // Hash the incoming token to compare with DB
            const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

            const user = await this.db('users')
                .where({
                    email: email.toLowerCase(), // stored lowercase
                    reset_token_hash: tokenHash,
                })
                .where('reset_token_expires_at', '>', new Date())
                .first();

            if (!user) {
                return ResponseUtil.badRequest(res, 'Invalid or expired reset token');
            }

            // Update password + clear reset token
            await this.userModel.update(user.id, { password: newPassword });
            await this.db('users')
                .where({ id: user.id })
                .update({
                    reset_token_hash: null,
                    reset_token_expires_at: null,
                    updated_at: new Date(),
                });

            // Whoever knew the old password must not keep a live session
            await revokeUserSessions(this.db, user.id);
            clearRefreshCookie(res);

            ResponseUtil.success(res, null, 'Password reset successfully');
        } catch (error) {
            logger.error('Reset password error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to reset password');
        }
    };

    /**
     * POST /auth/send-otp
     * Generates a 6-digit OTP, stores its hash and expiry, and "sends" it via SMS.
     */
    sendOtp = async (req, res) => {
        try {
            const { phone, role } = req.body;
            const { code } = await otpService.issue(this.db, { phone, role });

            // Send SMS (simulated — no SMS provider is wired yet)
            if (process.env.NODE_ENV === 'development') {
                console.debug(`[DEV] OTP for ${phone}: ${code}`);
            } else if (process.env.NODE_ENV === 'production') {
                logger.error('OTP generated but not delivered: no SMS provider is configured');
            }

            ResponseUtil.success(res, null, 'OTP sent successfully');
        } catch (error) {
            logger.error('Send OTP error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to send OTP');
        }
    };

    /**
     * POST /auth/verify-otp
     * Verifies the OTP, invalidates it, and returns authentication tokens.
     */
    verifyOtp = async (req, res) => {
        try {
            const { phone, code } = req.body;

            const { ok, expired, entry: otpEntry } = await otpService.verify(this.db, { phone, code });
            if (!ok) {
                return ResponseUtil.unauthorized(res, expired
                    ? 'OTP expiré'
                    : 'Code OTP incorrect. Veuillez vérifier le code reçu.');
            }

            const user = await this.db('users').where({ phone }).first();

            if (!user) {
                // Return a special registration token that allows access only to complete-registration
                const registrationToken = JWTUtil.generateRegistrationToken({ phone, role: otpEntry.role || 'passenger' });
                return ResponseUtil.success(res, {
                    needsRegistration: true,
                    registrationToken
                }, 'OTP verified. Please complete registration.');
            }

            if (!isAccountActive(user)) {
                return ResponseUtil.forbidden(res, 'Compte suspendu. Contactez le support.');
            }

            // Generate normal tokens for existing user
            const tokens = this._issueTokens(res, user);
            return ResponseUtil.success(res, { user: this.userModel.sanitize(user), ...tokens }, 'OTP verified successfully');
        } catch (error) {
            logger.error('Verify OTP error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to verify OTP');
        }
    };

    /**
     * POST /auth/complete-registration
     * Creates the user record AFTER OTP verification.
     */
    completeRegistration = async (req, res) => {
        try {
            const { registrationToken, firstName, lastName, role: requestedRole, wilayaCode, hasCar, hasLicenseTwoYears, gender, dateOfBirth, referredByCode } = req.body;

            // 1. Verify token safely to avoid uncaught jwt malformed errors
            let decoded;
            try {
                decoded = JWTUtil.verifyRegistrationToken(registrationToken);
            } catch (jwtError) {
                return ResponseUtil.unauthorized(res, 'Invalid registration token');
            }

            const { phone } = decoded;
            // Validated to passenger|driver; the token's role is only a default
            const role = requestedRole || (decoded.role === 'driver' ? 'driver' : 'passenger');

            // 2. Final check if user was created in the meantime
            const existing = await this.db('users').where({ phone }).first('id');
            if (existing) {
                return ResponseUtil.conflict(res, 'Un compte existe déjà avec ce numéro.');
            }

            // Single use, even if two requests race with the same token
            if (!(await JWTUtil.consume(registrationToken))) {
                return ResponseUtil.unauthorized(res, 'Registration token already used');
            }

            // 3. Create User
            const placeholderEmail = `user_${crypto.randomBytes(8).toString('hex')}@rohwinbghit.local`;

            // Handle date format conversion if needed (similar to users.controller)
            // Format date of birth correctly for PostgreSQL (YYYY-MM-DD)
            const DateUtil = require('../utils/date.util');
            const formattedDob = DateUtil.formatForDb(dateOfBirth);

            // 3a. Look up referrer
            let referrer = null;
            if (referredByCode) {
                referrer = await this.db('users')
                    .where({ referral_code: referredByCode.toUpperCase() })
                    .first('id');
            }

            // 3b. Generate a unique referral_code for the new user
            let referralCode = null;
            for (let attempt = 0; attempt < 10; attempt++) {
                const candidate = genReferralCode();
                const exists = await this.db('users').where({ referral_code: candidate }).first('id');
                if (!exists) { referralCode = candidate; break; }
            }
            if (!referralCode) {
                throw new Error('Failed to generate a unique referral code');
            }

            // 3c. Transactional insert: user + wallet + optional referral bonus
            const hashedPassword = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 12);

            const user = await this.db.transaction(async (trx) => {
                const [createdRow] = await trx('users')
                    .insert({
                        email: placeholderEmail.toLowerCase(),
                        password: hashedPassword,
                        phone,
                        first_name: firstName,
                        last_name: lastName,
                        date_of_birth: formattedDob,
                        gender,
                        role,
                        wilaya_code: parseInt(wilayaCode, 10) || null,
                        has_car: !!hasCar,
                        has_license_two_years: !!hasLicenseTwoYears,
                        is_verified: true,
                        is_active: true,
                        referral_code: referralCode,
                        referred_by: referrer ? referrer.id : null,
                        created_at: new Date(),
                        updated_at: new Date(),
                    })
                    .returning('*');

                // Provision a wallet for the new user
                await trx('wallets').insert({ user_id: createdRow.id });

                // Credit the referrer
                if (referrer) {
                    let wallet = await trx('wallets')
                        .where({ user_id: referrer.id })
                        .forUpdate()
                        .first();
                    if (!wallet) {
                        [wallet] = await trx('wallets').insert({ user_id: referrer.id }).returning('*');
                    }
                    const newBalance = parseFloat(wallet.balance) + REFERRAL_BONUS_DZD;
                    await trx('wallets')
                        .where({ id: wallet.id })
                        .update({ balance: newBalance, updated_at: new Date() });
                    await trx('wallet_transactions').insert({
                        wallet_id: wallet.id,
                        type: 'referral_bonus',
                        amount: REFERRAL_BONUS_DZD,
                        balance_after: newBalance,
                        description: `Parrainage — +${REFERRAL_BONUS_DZD} DZD`,
                        reference_id: createdRow.id,
                        reference_type: 'user',
                    });
                }

                return this.userModel.sanitize(createdRow);
            });

            // 4. Generate Tokens
            const tokens = this._issueTokens(res, user);
            
            // 5. Welcome Notification
            const NotificationService = require('../services/notification.service');
            try {
                await NotificationService.create(this.db, {
                    userId: user.id,
                    type: 'welcome',
                    title: 'Bienvenue sur RohWinBghit !',
                    message: 'Nous sommes ravis de t\'avoir parmi nous. Ton compte a été créé avec succès.',
                    actionUrl: '/',
                    channel: 'in_app' // Since they don't have an FCM token at this exact millisecond
                });
            } catch (err) { logger.warn('Welcome notification skipped', { error: err.message }); }

            ResponseUtil.created(res, { user, ...tokens }, 'Bienvenue ! Inscription terminée.');
        } catch (error) {
            logger.error('Complete registration error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Échec de l\'inscription');
        }
    };

    /**
     * POST /auth/sessions/logout-all
     * Invalidates every outstanding JWT for the current user by bumping last_logout_all_at.
     */
    logoutAllDevices = async (req, res) => {
        try {
            const now = await revokeUserSessions(this.db, req.user.userId);
            clearRefreshCookie(res);

            if (req.token) {
                try { await JWTUtil.blacklist(req.token); } catch (e) { /* ignore */ }
            }

            ResponseUtil.success(res, { loggedOutAt: now }, 'All sessions terminated');
        } catch (error) {
            logger.error('logoutAllDevices error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to log out all devices');
        }
    };

    /**
     * POST /auth/logout
     * Revokes the access token AND the refresh token of this session.
     */
    logout = async (req, res) => {
        try {
            const refreshToken = readRefreshToken(req);
            let refreshValid = false;
            if (refreshToken) {
                try {
                    JWTUtil.verifyRefreshToken(refreshToken);
                    refreshValid = true;
                } catch { /* forged or expired — nothing to revoke */ }
            }
            clearRefreshCookie(res);

            if (!req.token && !refreshValid) {
                return ResponseUtil.unauthorized(res, 'Access token required');
            }
            if (req.token) await JWTUtil.blacklist(req.token);
            if (refreshValid) await JWTUtil.blacklist(refreshToken);

            return ResponseUtil.success(res, null, 'Logged out successfully');
        } catch (error) {
            logger.error('Logout error', { error: error.message });
            return ResponseUtil.error(res, 'Logout failed');
        }
    };
}

module.exports = AuthController;
