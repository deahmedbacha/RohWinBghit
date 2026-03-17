/**
 * Auth Controller
 */
const crypto = require('crypto');
const ResponseUtil = require('../utils/response.util');
const JWTUtil = require('../utils/jwt.util');
const emailService = require('../services/email.service');

const RESET_TOKEN_EXPIRY_MINUTES = 60; // 1 hour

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
            const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

            // 2. Check if user exists
            let user = await this.userModel.findByPhone(phone);

            if (!user) {
                // Temporary/placeholder registration for new Mobile-First users
                const placeholderEmail = `user_${crypto.randomBytes(8).toString('hex')}@rohwinbghit.local`;
                await this.db('users').insert({
                    phone: phone,
                    first_name: firstName || 'Utilisateur',
                    last_name: lastName || 'Nouveau',
                    email: placeholderEmail,
                    password: crypto.randomBytes(32).toString('hex'), // Inaccessible password
                    role: role || 'passenger',
                    is_verified: false,
                    otp_hash: otpHash,
                    otp_expires_at: expiresAt
                });
            } else {
                // Update existing user with new OTP
                await this.db('users')
                    .where({ id: user.id })
                    .update({
                        otp_hash: otpHash,
                        otp_expires_at: expiresAt,
                        updated_at: new Date()
                    });
            }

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
            const { phone, code } = req.body;

            const otpHash = crypto.createHash('sha256').update(code.toString()).digest('hex');

            const userEntry = await this.db('users')
                .where({ phone: phone, otp_hash: otpHash })
                .where('otp_expires_at', '>', new Date())
                .first();

            if (!userEntry) {
                return ResponseUtil.unauthorized(res, 'Invalid or expired OTP');
            }

            // Invalidate the OTP to ensure single-use
            await this.db('users')
                .where({ id: userEntry.id })
                .update({
                    otp_hash: null,
                    otp_expires_at: null,
                    is_verified: true,
                    updated_at: new Date()
                });

            const user = await this.userModel.findById(userEntry.id);
            const tokens = JWTUtil.generateTokenPair(user);

            ResponseUtil.success(res, { user, ...tokens }, 'OTP verified successfully');
        } catch (error) {
            console.error('Verify OTP error:', error);
            ResponseUtil.error(res, 'Failed to verify OTP');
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
