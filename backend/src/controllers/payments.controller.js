/**
 * Payments Controller — wired to PaymentFactory strategy pattern
 */
const ResponseUtil = require('../utils/response.util');
const PaymentFactory = require('../services/patterns/payment/payment.factory');

class PaymentsController {
    constructor() {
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
}

module.exports = PaymentsController;
