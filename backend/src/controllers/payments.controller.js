/**
 * Payments Controller — wired to PaymentFactory strategy pattern
 */
const ResponseUtil = require('../utils/response.util');
const PaymentFactory = require('../services/patterns/payment/payment.factory');
const EncryptionService = require('../services/encryption.service');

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
            cash: { requiresConfirmation: true },
            stripe: {
                secretKey: process.env.STRIPE_SECRET_KEY,
                webhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
            },
            paypal: {
                clientId: process.env.PAYPAL_CLIENT_ID,
                clientSecret: process.env.PAYPAL_CLIENT_SECRET,
                sandbox: process.env.NODE_ENV !== 'production',
            },
        });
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
}

module.exports = PaymentsController;
