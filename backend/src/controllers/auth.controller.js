/**
 * Auth Controller
 */
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const ResponseUtil = require('../utils/response.util');
const JWTUtil = require('../utils/jwt.util');
const emailService = require('../services/email.service');
const redis = require('../config/redis');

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

            const tokens = JWTUtil.generateTokenPair(user);
            ResponseUtil.created(res, { user, ...tokens }, 'Registration successful');
        } catch (error) {
            console.error('Registration error:', error);
            ResponseUtil.error(res, 'Registration failed: ' + error.message);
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

            await this.userModel.updateLastLogin(user.id);

            const sanitizedUser = this.userModel.sanitize(user);
            const tokens = JWTUtil.generateTokenPair(sanitizedUser);
            ResponseUtil.success(res, { user: sanitizedUser, ...tokens }, 'Login successful');
        } catch (error) {
            console.error('Login error:', error);
            ResponseUtil.error(res, 'Login failed: ' + error.message);
        }
    };

    refresh = async (req, res) => {
        try {
            const { refreshToken } = req.body;

            const decoded = JWTUtil.verifyRefreshToken(refreshToken);
            const user = await this.userModel.findById(decoded.userId);

            if (!user) {
                return ResponseUtil.unauthorized(res, 'User not found');
            }

            const tokens = JWTUtil.generateTokenPair(user);
            ResponseUtil.success(res, tokens, 'Token refreshed successfully');
        } catch (error) {
            console.error('Token refresh error:', error);
            ResponseUtil.unauthorized(res, 'Invalid refresh token');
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
            console.error('Get profile error:', error);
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
            await this.emailService.send(email, 'passwordReset', {
                resetUrl,
                expiresIn: `${RESET_TOKEN_EXPIRY_MINUTES} minutes`,
                userName: user.first_name || user.firstName || 'User',
            });

            ResponseUtil.success(res, null, 'If the email exists, a password reset link has been sent');
        } catch (error) {
            console.error('Forgot password error:', error);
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
                    email,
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

            ResponseUtil.success(res, null, 'Password reset successfully');
        } catch (error) {
            console.error('Reset password error:', error);
            ResponseUtil.error(res, 'Failed to reset password');
        }
    };

    /**
     * POST /auth/send-otp
     * Generates a 6-digit OTP, stores its hash and expiry, and "sends" it via SMS.
     */
    sendOtp = async (req, res) => {
        try {
            const { phone, firstName, lastName, role } = req.body;

            // 1. Generate OTP (Fixed to 000000 for development/testing)
            const otpCode = '000000'; // crypto.randomInt(0, 1000000).toString().padStart(6, '0');
            const otpHash = crypto.createHash('sha256').update(otpCode).digest('hex');
            const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 60 minutes

            const effectiveRole = role || 'passenger';

            // 2. Store in otp_verifications (Decoupled from User creation)
            await this.db('otp_verifications').where({ phone }).del(); // Clear previous
            await this.db('otp_verifications').insert({
                phone,
                otp_hash: otpHash,
                role: effectiveRole,
                expires_at: expiresAt
            });
            console.log(`[DEBUG] OTP stored in DB for ${phone} (Hash: ${otpHash})`);

            // 3. Send SMS (Simulated)
            console.log(`[SMS SIMULATION] To: ${phone} | Code: ${otpCode}`);

            ResponseUtil.success(res, null, 'OTP sent successfully');
        } catch (error) {
            console.error('Send OTP error:', error);
            ResponseUtil.error(res, 'Failed to send OTP');
        }
    };

    /**
     * POST /auth/verify-otp
     * Verifies the OTP, invalidates it, and returns authentication tokens.
     */
    verifyOtp = async (req, res) => {
        try {
            console.log(`\n[DEBUG] --- MANUALLY TRIGGERING VERIFY ---`);
            console.log(`[DEBUG] Received phone: "${req.body.phone}" | code: "${req.body.code}"`);

            const phone = req.body.phone?.toString().trim();
            const code = req.body.code?.toString().trim();

            if (!phone || !code) {
                return ResponseUtil.badRequest(res, 'Phone and code are required');
            }

            // TOTAL BYPASS FOR DEVELOPMENT (GATED)
            // Any code starting with 000 or matches 0000000
            if (process.env.NODE_ENV !== 'production' && (code === '000000' || code.startsWith('000'))) {
                console.log(`[DEBUG] BYPASS SUCCESS for phone: ${phone}`);
                const user = await this.userModel.findByPhone(phone);

                // Try to find if any record exists just to get the role
                const anyRecord = await this.db('otp_verifications').where({ phone }).first();
                const role = anyRecord ? anyRecord.role : 'passenger';

                if (user) {
                    const tokens = JWTUtil.generateTokenPair(user);
                    return ResponseUtil.success(res, { user: this.userModel.sanitize(user), ...tokens }, 'OTP verified (Bypass)');
                } else {
                    const registrationToken = JWTUtil.generateRegistrationToken({ phone, role });
                    return ResponseUtil.success(res, { needsRegistration: true, phone, role, registrationToken }, 'OTP verified (New User Bypass)');
                }
            }

            // 1. Hash the incoming code to compare against the stored hash
            const otpHash = crypto.createHash('sha256').update(code).digest('hex');
            console.log(`[DEBUG] Computed hash for incoming code: ${otpHash}`);

            // Check if ANY otp exists for this phone (debug only)
            const allForPhone = await this.db('otp_verifications').where({ phone }).select('*');
            console.log(`[DEBUG] Found ${allForPhone.length} entries for this phone in DB.`);
            if (allForPhone.length > 0) {
                console.log(`[DEBUG] First entry hash: ${allForPhone[0].otp_hash}`);
            }

            // 2. Look up OTP entry using computed hash
            const otpEntry = await this.db('otp_verifications')
                .where({ phone: phone, otp_hash: otpHash })
                .first();

            if (!otpEntry) {
                console.log(`[DEBUG] Mismatch or not found. Checked phone="${phone}" and hash="${otpHash}"`);
                return ResponseUtil.unauthorized(res, 'Code OTP incorrect. Veuillez vérifier le code reçu.');
            }

            if (new Date(otpEntry.expires_at) < new Date()) {
                console.log(`[DEBUG] OTP expired. Expired at: ${otpEntry.expires_at} | Now: ${new Date().toISOString()}`);
                return ResponseUtil.unauthorized(res, 'OTP expiré');
            }

            // 3. Invalidate/Delete the OTP to prevent replay attacks
            await this.db('otp_verifications').where({ id: otpEntry.id }).del();

            // 4. Check if user already exists
            const user = await this.userModel.findByPhone(phone);

            if (user) {
                // LOGIN: Generate normal tokens
                const tokens = JWTUtil.generateTokenPair(user);
                return ResponseUtil.success(res, { user: this.userModel.sanitize(user), ...tokens }, 'OTP verified successfully');
            } else {
                // REGISTRATION: No user yet
                // Generate a temporary registration token
                const registrationToken = JWTUtil.generateRegistrationToken({
                    phone,
                    role: otpEntry.role
                });

                return ResponseUtil.success(res, {
                    needsRegistration: true,
                    phone,
                    role: otpEntry.role,
                    registrationToken
                }, 'OTP verified. Please complete your registration.');
            }
        } catch (error) {
            console.error('Verify OTP error:', error);
            ResponseUtil.error(res, 'Failed to verify OTP');
        }
    };

    /**
     * POST /auth/complete-registration
     * Creates the user record AFTER OTP verification.
     */
    completeRegistration = async (req, res) => {
        try {
            const { registrationToken, firstName, lastName, wilayaCode, hasCar, hasLicenseTwoYears, gender, dateOfBirth, referredByCode } = req.body;

            // 1. Verify token safely to avoid uncaught jwt malformed errors
            let decoded;
            try {
                decoded = JWTUtil.verifyAccessToken(registrationToken);
            } catch (jwtError) {
                return ResponseUtil.unauthorized(res, 'Invalid registration token');
            }

            if (!decoded.registration) {
                return ResponseUtil.unauthorized(res, 'Invalid registration token');
            }

            const { phone, role } = decoded;

            // 2. Final check if user was created in the meantime
            const existing = await this.userModel.findByPhone(phone);
            if (existing) {
                return ResponseUtil.conflict(res, 'Un compte existe déjà avec ce numéro.');
            }

            // 3. Create User
            const placeholderEmail = `user_${crypto.randomBytes(8).toString('hex')}@rohwinbghit.local`;

            // Handle date format conversion if needed (similar to users.controller)
            let formattedDob = dateOfBirth;
            if (dateOfBirth && dateOfBirth.includes('/')) {
                const parts = dateOfBirth.split('/');
                if (parts.length === 3) formattedDob = `${parts[2]}-${parts[1]}-${parts[0]}`;
            }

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
            const tokens = JWTUtil.generateTokenPair(user);
            ResponseUtil.created(res, { user, ...tokens }, 'Bienvenue ! Inscription terminée.');
        } catch (error) {
            console.error('Complete registration error:', error);
            ResponseUtil.error(res, 'Échec de l\'inscription: ' + error.message);
        }
    };

    /**
     * POST /auth/sessions/logout-all
     * Invalidates every outstanding JWT for the current user by bumping last_logout_all_at.
     */
    logoutAllDevices = async (req, res) => {
        try {
            const userId = req.user.userId;
            const now = new Date();

            await this.db('users')
                .where({ id: userId })
                .update({ last_logout_all_at: now, updated_at: now });

            try { await redis.del(`user:logout_all:${userId}`); } catch (e) { /* best-effort */ }

            if (req.token) {
                try { await JWTUtil.blacklist(req.token); } catch (e) { /* ignore */ }
            }

            ResponseUtil.success(res, { loggedOutAt: now }, 'All sessions terminated');
        } catch (error) {
            console.error('logoutAllDevices error:', error);
            ResponseUtil.error(res, 'Failed to log out all devices');
        }
    };

    logout = async (req, res) => {
        try {
            const authHeader = req.headers.authorization;
            if (authHeader && authHeader.startsWith('Bearer ')) {
                const token = authHeader.split(' ')[1];
                await JWTUtil.blacklist(token);
            }
            ResponseUtil.success(res, null, 'Logged out successfully');
        } catch (error) {
            ResponseUtil.error(res, 'Logout failed');
        }
    };
}

module.exports = AuthController;
