/**
 * Payments Controller — wired to PaymentFactory strategy pattern
 */
const ResponseUtil = require('../utils/response.util');
const PaymentFactory = require('../services/patterns/payment/payment.factory');
const EncryptionService = require('../services/encryption.service');
const ChargilyService = require('../services/chargily.service');

async function ensureWallet(db, userId) {
    let wallet = await db('wallets').where({ user_id: userId }).first();
    if (!wallet) {
        [wallet] = await db('wallets').insert({ user_id: userId }).returning('*');
    }
    return wallet;
}

function formatCard(row) {
    return {
        id: row.id,
        type: row.type,
        lastFour: row.last_four,
        cardholderName: row.cardholder_name,
        expiryMonth: row.expiry_month,
        expiryYear: row.expiry_year,
        isDefault: row.is_default,
        createdAt: row.created_at,
    };
}

function formatTransaction(row) {
    return {
        id: row.id,
        type: row.type,
        amount: parseFloat(row.amount),
        balanceAfter: parseFloat(row.balance_after),
        description: row.description,
        referenceId: row.reference_id,
        referenceType: row.reference_type,
        createdAt: row.created_at,
    };
}

class PaymentsController {
    constructor(deps = {}) {
        this.db = deps.db;
        this.paymentFactory = new PaymentFactory({
            cib: { testMode: process.env.NODE_ENV !== 'production' },
            edahabia: { testMode: process.env.NODE_ENV !== 'production' },
            cash: { requiresConfirmation: true }
        });
        this.chargily = new ChargilyService();
    }

    getMethods = (req, res) => {
        try {
            const methods = this.paymentFactory.getAvailableMethods();
            ResponseUtil.success(res, methods, 'Payment methods retrieved');
        } catch (error) {
            ResponseUtil.error(res, 'Failed to get payment methods');
        }
    };

    process = async (req, res) => {
        try {
            const { method, amount, currency, bookingId, ...paymentData } = req.body;

            if (!method || !amount || !bookingId) {
                return ResponseUtil.badRequest(res, 'method, amount, and bookingId are required');
            }

            if (!this.paymentFactory.isMethodAvailable(method)) {
                return ResponseUtil.badRequest(res, `Payment method not supported: ${method}`);
            }

            const result = await this.paymentFactory.processPayment(method, {
                amount,
                currency: currency || 'DZD',
                bookingId,
                ...paymentData,
            });

            if (!result.success) {
                return ResponseUtil.badRequest(res, result.error || 'Payment failed', result);
            }

            ResponseUtil.success(res, result, 'Payment processed');
        } catch (error) {
            console.error('Payment processing error:', error);
            ResponseUtil.error(res, 'Failed to process payment: ' + error.message);
        }
    };

    createIntent = async (req, res) => {
        try {
            const { method, amount, currency, bookingId } = req.body;

            if (!method || !amount || !bookingId) {
                return ResponseUtil.badRequest(res, 'method, amount, and bookingId are required');
            }

            // For card-based methods, create a payment intent
            const result = await this.paymentFactory.processPayment(method, {
                amount,
                currency: currency || 'DZD',
                bookingId,
                intentOnly: true,
            });

            ResponseUtil.success(res, result, 'Payment intent created');
        } catch (error) {
            ResponseUtil.error(res, 'Failed to create payment intent: ' + error.message);
        }
    };

    refund = async (req, res) => {
        try {
            const { method, amount, transactionId } = req.body;

            if (!method || !transactionId) {
                return ResponseUtil.badRequest(res, 'method and transactionId are required');
            }

            const result = await this.paymentFactory.refundPayment(method, {
                transactionId,
                amount,
                bookingId: req.params.bookingId,
            });

            if (!result.success) {
                return ResponseUtil.badRequest(res, result.error || 'Refund failed', result);
            }

            ResponseUtil.success(res, result, 'Refund processed');
        } catch (error) {
            console.error('Refund error:', error);
            ResponseUtil.error(res, 'Failed to process refund: ' + error.message);
        }
    };

    redeemGiftCard = async (req, res) => {
        try {
            const { code } = req.body;
            if (!code) {
                return ResponseUtil.badRequest(res, 'Le code de la carte cadeau est requis');
            }

            const cleanCode = code.toUpperCase().trim();
            const userId = req.user.userId || req.user.id;

            // Use transaction to prevent race conditions (double spending)
            const result = await this.db.transaction(async (trx) => {
                const giftCard = await trx('gift_cards')
                    .where({ code: cleanCode })
                    .forUpdate()
                    .first();

                if (!giftCard) throw new Error('Code invalide ou introuvable');
                if (giftCard.is_used) throw new Error('Ce code a déjà été utilisé');
                if (giftCard.expires_at && new Date(giftCard.expires_at) < new Date()) {
                    throw new Error('Ce code a expiré');
                }

                await trx('gift_cards')
                    .where({ id: giftCard.id })
                    .update({
                        is_used: true,
                        used_by: userId,
                        used_at: new Date(),
                    });

                let wallet = await trx('wallets')
                    .where({ user_id: userId })
                    .forUpdate()
                    .first();
                if (!wallet) {
                    [wallet] = await trx('wallets').insert({ user_id: userId }).returning('*');
                }

                const amount = parseFloat(giftCard.amount);
                const newBalance = parseFloat(wallet.balance) + amount;

                await trx('wallets')
                    .where({ id: wallet.id })
                    .update({ balance: newBalance, updated_at: new Date() });

                await trx('wallet_transactions').insert({
                    wallet_id: wallet.id,
                    type: 'recharge_gift',
                    amount,
                    balance_after: newBalance,
                    description: `Carte cadeau ${cleanCode}`,
                    reference_id: giftCard.id,
                    reference_type: 'gift_card',
                });

                return { amountAdded: amount, newBalance };
            });

            ResponseUtil.success(res, result, `${result.amountAdded} DZD ont été ajoutés à votre solde`);
        } catch (error) {
            console.error('GiftCard redeem error:', error);
            ResponseUtil.badRequest(res, error.message);
        }
    };

    // ─────────────────────────────────────────────────────────────────
    // GET /payments/methods/cards
    // ─────────────────────────────────────────────────────────────────
    listPaymentMethods = async (req, res) => {
        try {
            const rows = await this.db('payment_methods')
                .where({ user_id: req.user.userId })
                .whereNull('deleted_at')
                .orderBy([{ column: 'is_default', order: 'desc' }, { column: 'created_at', order: 'desc' }]);

            ResponseUtil.success(res, { cards: rows.map(formatCard) }, 'Cards retrieved');
        } catch (error) {
            console.error('listPaymentMethods error:', error);
            ResponseUtil.error(res, 'Failed to list cards');
        }
    };

    // ─────────────────────────────────────────────────────────────────
    // POST /payments/methods/cards
    // ─────────────────────────────────────────────────────────────────
    addPaymentMethod = async (req, res) => {
        try {
            const { type, cardNumber, cardholderName, expiryMonth, expiryYear } = req.body;
            const cleanNumber = cardNumber.replace(/\s+/g, '');
            const lastFour = cleanNumber.slice(-4);

            const enc = EncryptionService.encrypt(cleanNumber);

            const existingCount = await this.db('payment_methods')
                .where({ user_id: req.user.userId })
                .whereNull('deleted_at')
                .count('* as c')
                .first();
            const isFirst = parseInt(existingCount.c) === 0;

            const [row] = await this.db('payment_methods')
                .insert({
                    user_id: req.user.userId,
                    type,
                    card_number_encrypted: enc.encrypted,
                    card_number_iv: enc.iv,
                    card_number_auth_tag: enc.authTag,
                    card_number_salt: enc.salt,
                    last_four: lastFour,
                    cardholder_name: cardholderName,
                    expiry_month: expiryMonth,
                    expiry_year: expiryYear,
                    is_default: isFirst,
                    created_at: new Date(),
                    updated_at: new Date(),
                })
                .returning('*');

            ResponseUtil.created(res, { card: formatCard(row) }, 'Card added');
        } catch (error) {
            console.error('addPaymentMethod error:', error);
            ResponseUtil.error(res, 'Failed to add card: ' + error.message);
        }
    };

    // ─────────────────────────────────────────────────────────────────
    // DELETE /payments/methods/cards/:id
    // ─────────────────────────────────────────────────────────────────
    deletePaymentMethod = async (req, res) => {
        try {
            const updated = await this.db('payment_methods')
                .where({ id: req.params.id, user_id: req.user.userId })
                .whereNull('deleted_at')
                .update({ deleted_at: new Date(), updated_at: new Date() });

            if (!updated) return ResponseUtil.notFound(res, 'Card not found');
            ResponseUtil.success(res, null, 'Card removed');
        } catch (error) {
            console.error('deletePaymentMethod error:', error);
            ResponseUtil.error(res, 'Failed to remove card');
        }
    };

    // ─────────────────────────────────────────────────────────────────
    // GET /payments/wallet
    // ─────────────────────────────────────────────────────────────────
    getWallet = async (req, res) => {
        try {
            const wallet = await ensureWallet(this.db, req.user.userId);
            ResponseUtil.success(res, {
                balance: parseFloat(wallet.balance),
                currency: wallet.currency,
            }, 'Wallet retrieved');
        } catch (error) {
            console.error('getWallet error:', error);
            ResponseUtil.error(res, 'Failed to fetch wallet');
        }
    };

    // ─────────────────────────────────────────────────────────────────
    // GET /payments/wallet/history
    // ─────────────────────────────────────────────────────────────────
    getWalletHistory = async (req, res) => {
        try {
            const page = Math.max(1, parseInt(req.query.page) || 1);
            const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 30));
            const wallet = await ensureWallet(this.db, req.user.userId);

            const rows = await this.db('wallet_transactions')
                .where({ wallet_id: wallet.id })
                .orderBy('created_at', 'desc')
                .limit(limit)
                .offset((page - 1) * limit);

            ResponseUtil.success(res, {
                transactions: rows.map(formatTransaction),
                page,
                limit,
            }, 'Wallet history retrieved');
        } catch (error) {
            console.error('getWalletHistory error:', error);
            ResponseUtil.error(res, 'Failed to fetch wallet history');
        }
    };

    // ─────────────────────────────────────────────────────────────────
    // POST /payments/wallet/redeem-code — prepaid recharge code
    // ─────────────────────────────────────────────────────────────────
    redeemCode = async (req, res) => {
        try {
            const raw = String(req.body?.code || '');
            // tolerate spaces/dashes/case: 'rwb 1234-abcd' === 'RWB1234ABCD'
            const normalized = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
            if (normalized.length < 6) {
                return ResponseUtil.error(res, 'Code invalide.', 400, { code: 'INVALID_CODE' });
            }

            const result = await this.db.transaction(async (trx) => {
                const codeRow = await trx('recharge_codes')
                    .whereRaw("UPPER(REPLACE(REPLACE(code, '-', ''), ' ', '')) = ?", [normalized])
                    .forUpdate()
                    .first();
                if (!codeRow) throw new Error('CODE_NOT_FOUND');
                if (codeRow.status === 'used') throw new Error('CODE_USED');
                if (codeRow.status !== 'active') throw new Error('CODE_DISABLED');

                let wallet = await trx('wallets').where({ user_id: req.user.userId }).forUpdate().first();
                if (!wallet) {
                    [wallet] = await trx('wallets').insert({ user_id: req.user.userId }).returning('*');
                }

                const amount = parseFloat(codeRow.amount);
                const newBalance = parseFloat(wallet.balance) + amount;
                await trx('wallets').where({ id: wallet.id }).update({ balance: newBalance, updated_at: new Date() });
                await trx('wallet_transactions').insert({
                    wallet_id: wallet.id,
                    type: 'recharge_gift',
                    amount,
                    balance_after: newBalance,
                    description: `Code de recharge ${codeRow.code}`,
                    reference_id: codeRow.id,
                    reference_type: 'recharge_code',
                });
                await trx('recharge_codes').where({ id: codeRow.id }).update({
                    status: 'used',
                    used_by: req.user.userId,
                    used_at: new Date(),
                    updated_at: new Date(),
                });

                return { amount, newBalance };
            });

            ResponseUtil.success(res, {
                amount: result.amount,
                balance: result.newBalance,
            }, `Recharge de ${result.amount} DZD effectuée`);
        } catch (error) {
            if (error.message === 'CODE_NOT_FOUND') {
                return ResponseUtil.error(res, 'Ce code de recharge n\'existe pas.', 404, { code: 'CODE_NOT_FOUND' });
            }
            if (error.message === 'CODE_USED') {
                return ResponseUtil.error(res, 'Ce code a déjà été utilisé.', 400, { code: 'CODE_USED' });
            }
            if (error.message === 'CODE_DISABLED') {
                return ResponseUtil.error(res, 'Ce code n\'est plus valide.', 400, { code: 'CODE_DISABLED' });
            }
            console.error('redeemCode error:', error);
            ResponseUtil.error(res, 'Échec de la recharge');
        }
    };

    // ─────────────────────────────────────────────────────────────────
    // POST /payments/wallet/recharge
    // ─────────────────────────────────────────────────────────────────
    rechargeWallet = async (req, res) => {
        try {
            const { amount, paymentMethodId } = req.body;

            const card = await this.db('payment_methods')
                .where({ id: paymentMethodId, user_id: req.user.userId })
                .whereNull('deleted_at')
                .first();
            if (!card) return ResponseUtil.notFound(res, 'Card not found');

            // Simulated card charge in dev — plug PaymentFactory here in prod
            const result = await this.db.transaction(async (trx) => {
                let wallet = await trx('wallets')
                    .where({ user_id: req.user.userId })
                    .forUpdate()
                    .first();
                if (!wallet) {
                    [wallet] = await trx('wallets').insert({ user_id: req.user.userId }).returning('*');
                }

                const newBalance = parseFloat(wallet.balance) + parseFloat(amount);
                await trx('wallets')
                    .where({ id: wallet.id })
                    .update({ balance: newBalance, updated_at: new Date() });

                await trx('wallet_transactions').insert({
                    wallet_id: wallet.id,
                    type: 'recharge_card',
                    amount: parseFloat(amount),
                    balance_after: newBalance,
                    description: `Recharge ${card.type.toUpperCase()} •••• ${card.last_four}`,
                    reference_id: card.id,
                    reference_type: 'payment_method',
                });

                return { newBalance };
            });

            ResponseUtil.success(res, result, `${amount} DZD ajoutés à votre solde`);
        } catch (error) {
            console.error('rechargeWallet error:', error);
            ResponseUtil.error(res, 'Failed to recharge wallet: ' + error.message);
        }
    };

    // ═════════════════════════════════════════════════════════════════════
    //  Chargily Pay V2 — hosted-redirect flow for CIB / Edahabia
    // ═════════════════════════════════════════════════════════════════════

    /**
     * POST /payments/chargily/checkout
     * Body: { purpose: 'booking'|'wallet_recharge', paymentMethod: 'cib'|'edahabia',
     *         bookingId?: string, amount?: number }
     *
     * For 'booking': bookingId is required; amount is derived from bookings.total_price.
     * For 'wallet_recharge': amount is required.
     * Returns: { sessionId, checkoutUrl }
     */
    createChargilyCheckout = async (req, res) => {
        try {
            if (!this.chargily.isConfigured()) {
                return ResponseUtil.error(res, 'Chargily is not configured on this server', 503);
            }
            if (!this.chargily.looksLikeSecretKey()) {
                console.warn('[Chargily] CHARGILY_SECRET_KEY does not have a *_sk_ prefix — expect a 401 from Chargily');
            }

            const { purpose, paymentMethod, bookingId } = req.body;
            if (!['booking', 'wallet_recharge'].includes(purpose)) {
                return ResponseUtil.badRequest(res, 'Invalid purpose');
            }
            if (!['cib', 'edahabia'].includes(paymentMethod)) {
                return ResponseUtil.badRequest(res, 'paymentMethod must be cib or edahabia');
            }

            const userId = req.user.userId || req.user.id;
            let amount;
            let description;

            if (purpose === 'booking') {
                if (!bookingId) return ResponseUtil.badRequest(res, 'bookingId is required');
                const booking = await this.db('bookings')
                    .where({ id: bookingId, passenger_id: userId })
                    .first();
                if (!booking) return ResponseUtil.notFound(res, 'Booking not found');
                if (booking.payment_status === 'paid') {
                    return ResponseUtil.badRequest(res, 'Booking already paid');
                }
                amount = Math.round(parseFloat(booking.total_price));
                description = `Réservation #${booking.id.slice(0, 8)}`;
            } else {
                const amt = Number(req.body.amount);
                if (!Number.isFinite(amt) || amt <= 0 || amt > 1_000_000) {
                    return ResponseUtil.badRequest(res, 'Invalid amount');
                }
                amount = Math.round(amt);
                description = `Recharge portefeuille`;
            }

            const webAppUrl = process.env.APP_PUBLIC_URL || 'http://localhost:5173';
            const apiPublicUrl = process.env.API_PUBLIC_URL || '';

            const [session] = await this.db('payment_sessions')
                .insert({
                    user_id: userId,
                    purpose,
                    booking_id: purpose === 'booking' ? bookingId : null,
                    provider: 'chargily',
                    payment_method: paymentMethod,
                    amount,
                    currency: 'dzd',
                    status: 'pending',
                })
                .returning('*');

            const successUrl = `${webAppUrl}/passenger/payments/result?session=${session.id}&status=success`;
            const failureUrl = `${webAppUrl}/passenger/payments/result?session=${session.id}&status=failure`;
            // Chargily only accepts a real public HTTPS webhook URL. A LAN/HTTP
            // value (e.g. http://192.168.x.x:8080) makes Chargily reject the
            // checkout ("webhook endpoint must be a valid URL"). In test mode we
            // don't need the webhook — payment is reconciled when the app polls
            // the session — so we only send it when it's a public https URL.
            const isPublicHttps = /^https:\/\//i.test(apiPublicUrl) && !/localhost|127\.0\.0\.1|192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\./.test(apiPublicUrl);
            const webhookEndpoint = isPublicHttps ? `${apiPublicUrl}/api/payments/chargily/webhook` : undefined;

            const checkout = await this.chargily.createCheckout({
                amount,
                paymentMethod,
                successUrl,
                failureUrl,
                webhookEndpoint,
                description,
                locale: 'fr',
                metadata: { session_id: session.id, purpose, user_id: userId },
            });

            await this.db('payment_sessions')
                .where({ id: session.id })
                .update({
                    provider_checkout_id: checkout.id,
                    checkout_url: checkout.checkout_url,
                    provider_payload: checkout,
                    updated_at: new Date(),
                });

            ResponseUtil.success(res, {
                sessionId: session.id,
                checkoutUrl: checkout.checkout_url,
            }, 'Chargily checkout created');
        } catch (error) {
            const providerStatus = error?.response?.status;
            const providerBody = error?.response?.data;
            console.error('createChargilyCheckout error:', providerStatus, providerBody || error.message);

            // Forward Chargily's error as 502 (Bad Gateway) so we don't collide with
            // our own auth 401 handling on the client (which would try to refresh tokens).
            if (providerStatus) {
                const providerMsg = providerBody?.message
                    || providerBody?.error
                    || (typeof providerBody === 'string' ? providerBody : null)
                    || `Chargily API returned ${providerStatus}`;
                return ResponseUtil.error(res, `Chargily: ${providerMsg}`, 502);
            }
            ResponseUtil.error(res, 'Failed to create Chargily checkout: ' + error.message);
        }
    };

    /**
     * GET /payments/chargily/session/:id
     * Returns current session status — used by the success/failure page
     * to know when the webhook has landed.
     */
    getChargilySession = async (req, res) => {
        try {
            const userId = req.user.userId || req.user.id;
            let session = await this.db('payment_sessions')
                .where({ id: req.params.id, user_id: userId })
                .first();
            if (!session) return ResponseUtil.notFound(res, 'Session not found');

            // ── Reconciliation on poll ────────────────────────────────────────
            // Webhooks can't reach a localhost / dev server, so when the client
            // polls a still-pending session we ask Chargily directly for the
            // authoritative checkout status and apply the same handlers the
            // webhook would. Both handlers are idempotent (row-locked guard),
            // so this is safe even if a webhook also lands.
            if (session.status === 'pending' && session.provider_checkout_id && this.chargily.isConfigured()) {
                try {
                    const checkout = await this.chargily.getCheckout(session.provider_checkout_id);
                    const remoteStatus = checkout?.status;
                    if (remoteStatus === 'paid') {
                        await this._handleChargilyPaid(session, checkout);
                    } else if (['failed', 'canceled', 'expired'].includes(remoteStatus)) {
                        await this._handleChargilyFailed(session, checkout, `checkout.${remoteStatus}`);
                    }
                    if (remoteStatus && remoteStatus !== 'pending') {
                        session = await this.db('payment_sessions').where({ id: session.id }).first();
                    }
                } catch (e) {
                    // Chargily unreachable / bad key → fall back to the local status
                    console.warn('[Chargily] reconcile poll failed:', e.response?.status || e.message);
                }
            }

            ResponseUtil.success(res, {
                id: session.id,
                status: session.status,
                purpose: session.purpose,
                paymentMethod: session.payment_method,
                amount: parseFloat(session.amount),
                currency: session.currency,
                bookingId: session.booking_id,
                paidAt: session.paid_at,
            }, 'Session retrieved');
        } catch (error) {
            console.error('getChargilySession error:', error);
            ResponseUtil.error(res, 'Failed to fetch session');
        }
    };

    /**
     * POST /payments/chargily/webhook   (no auth — public endpoint)
     * Raw body (Buffer) expected via express.raw middleware; signature in "signature" header.
     */
    chargilyWebhook = async (req, res) => {
        try {
            const raw = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : (typeof req.body === 'string' ? req.body : JSON.stringify(req.body));
            const signature = req.headers['signature'];

            if (!this.chargily.verifyWebhookSignature(raw, signature)) {
                console.warn('[Chargily] Invalid webhook signature');
                return res.status(403).json({ error: 'invalid signature' });
            }

            const event = JSON.parse(raw);
            const type = event.type;
            const checkout = event.data || {};
            const checkoutId = checkout.id;

            const session = await this.db('payment_sessions')
                .where({ provider_checkout_id: checkoutId })
                .first();

            if (!session) {
                console.warn(`[Chargily] Webhook for unknown checkout ${checkoutId}`);
                return res.status(200).json({ ok: true });
            }
            if (session.status !== 'pending') {
                return res.status(200).json({ ok: true }); // idempotent
            }

            if (type === 'checkout.paid') {
                await this._handleChargilyPaid(session, checkout);
            } else if (type === 'checkout.failed' || type === 'checkout.canceled' || type === 'checkout.expired') {
                await this._handleChargilyFailed(session, checkout, type);
            }

            return res.status(200).json({ ok: true });
        } catch (error) {
            console.error('chargilyWebhook error:', error);
            return res.status(500).json({ error: 'webhook handler failed' });
        }
    };

    _handleChargilyPaid = async (session, checkout) => {
        await this.db.transaction(async (trx) => {
            const fresh = await trx('payment_sessions').where({ id: session.id }).forUpdate().first();
            if (!fresh || fresh.status !== 'pending') return; // race guard

            await trx('payment_sessions').where({ id: session.id }).update({
                status: 'paid',
                paid_at: new Date(),
                provider_payload: checkout,
                updated_at: new Date(),
            });

            if (session.purpose === 'booking' && session.booking_id) {
                await trx('bookings').where({ id: session.booking_id }).update({
                    payment_status: 'paid',
                    status: 'confirmed',
                    updated_at: new Date(),
                });
            } else if (session.purpose === 'wallet_recharge') {
                let wallet = await trx('wallets').where({ user_id: session.user_id }).forUpdate().first();
                if (!wallet) {
                    [wallet] = await trx('wallets').insert({ user_id: session.user_id }).returning('*');
                }
                const amount = parseFloat(session.amount);
                const newBalance = parseFloat(wallet.balance) + amount;
                await trx('wallets').where({ id: wallet.id }).update({
                    balance: newBalance,
                    updated_at: new Date(),
                });
                await trx('wallet_transactions').insert({
                    wallet_id: wallet.id,
                    type: 'recharge_card',
                    amount,
                    balance_after: newBalance,
                    description: `Recharge ${session.payment_method.toUpperCase()} via Chargily`,
                    reference_id: session.id,
                    reference_type: 'payment_session',
                });
            }
        });
    };

    _handleChargilyFailed = async (session, checkout, eventType) => {
        await this.db.transaction(async (trx) => {
            const fresh = await trx('payment_sessions').where({ id: session.id }).forUpdate().first();
            if (!fresh || fresh.status !== 'pending') return;

            const mapped = eventType === 'checkout.canceled' ? 'canceled'
                : eventType === 'checkout.expired' ? 'expired' : 'failed';

            await trx('payment_sessions').where({ id: session.id }).update({
                status: mapped,
                provider_payload: checkout,
                updated_at: new Date(),
            });

            if (session.purpose === 'booking' && session.booking_id) {
                // Release the seats held by this pending booking
                const booking = await trx('bookings').where({ id: session.booking_id }).forUpdate().first();
                if (booking && booking.status === 'pending' && booking.payment_status !== 'paid') {
                    await trx('trips')
                        .where({ id: booking.trip_id })
                        .increment('available_seats', booking.num_seats);
                    await trx('trip_waypoints')
                        .where({ trip_id: booking.trip_id })
                        .increment('available_seats_from_here', booking.num_seats);
                    await trx('bookings').where({ id: booking.id }).update({
                        status: 'canceled',
                        payment_status: 'failed',
                        cancel_reason: `payment_${mapped}`,
                        updated_at: new Date(),
                    });
                }
            }
        });
    };
}

module.exports = PaymentsController;
