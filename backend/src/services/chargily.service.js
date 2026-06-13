/**
 * Chargily Pay V2 client
 * Docs: https://dev.chargily.com/pay-v2/
 *
 * Hosted-redirect flow:
 *   1. createCheckout() → { checkout_url } → redirect the user to that URL
 *   2. Chargily POSTs /webhook on payment event; verify HMAC-SHA256 signature
 *      on the raw request body using the secret key
 */

const axios = require('axios');
const crypto = require('crypto');

const TEST_BASE = 'https://pay.chargily.net/test/api/v2';
const LIVE_BASE = 'https://pay.chargily.net/api/v2';

class ChargilyService {
    constructor(config = {}) {
        this.secretKey = config.secretKey || process.env.CHARGILY_SECRET_KEY || '';
        this.livemode = config.livemode ?? (process.env.CHARGILY_LIVEMODE === 'true');
        this.baseUrl = (config.baseUrl || process.env.CHARGILY_BASE_URL || (this.livemode ? LIVE_BASE : TEST_BASE)).replace(/\/+$/, '');
    }

    isConfigured() {
        return Boolean(this.secretKey);
    }

    /**
     * Returns true only if the configured key has the `*_sk_` prefix expected
     * by Chargily's server-to-server API. Public (`*_pk_`) keys will be rejected
     * by Chargily with a 401. Used for a friendlier warning in logs.
     */
    looksLikeSecretKey() {
        return Boolean(this.secretKey) &&
            (this.secretKey.startsWith('test_sk_') || this.secretKey.startsWith('live_sk_'));
    }

    _client() {
        return axios.create({
            baseURL: this.baseUrl,
            headers: {
                Authorization: `Bearer ${this.secretKey}`,
                'Content-Type': 'application/json',
            },
            timeout: 15000,
        });
    }

    /**
     * Create a hosted checkout session.
     * Chargily expects integer amount in DZD (no decimals).
     *
     * @param {object} params
     * @param {number} params.amount            amount in DZD (integer)
     * @param {'cib'|'edahabia'|'chargily_app'} params.paymentMethod
     * @param {string} params.successUrl
     * @param {string} params.failureUrl
     * @param {string} [params.webhookEndpoint]
     * @param {string} [params.description]
     * @param {'ar'|'en'|'fr'} [params.locale]
     * @param {object} [params.metadata]
     * @param {string} [params.customerId]
     */
    async createCheckout(params) {
        if (!this.secretKey) {
            throw new Error('CHARGILY_SECRET_KEY is not configured');
        }

        const body = {
            amount: Math.round(Number(params.amount)),
            currency: 'dzd',
            payment_method: params.paymentMethod || 'edahabia',
            success_url: params.successUrl,
            failure_url: params.failureUrl,
            locale: params.locale || 'fr',
        };

        if (params.webhookEndpoint) body.webhook_endpoint = params.webhookEndpoint;
        if (params.description) body.description = params.description;
        if (params.metadata) body.metadata = params.metadata;
        if (params.customerId) body.customer_id = params.customerId;

        const { data } = await this._client().post('/checkouts', body);
        return data;
    }

    async getCheckout(checkoutId) {
        const { data } = await this._client().get(`/checkouts/${checkoutId}`);
        return data;
    }

    /**
     * Verify an incoming webhook signature.
     * @param {string} rawBody       raw request body as string (not parsed JSON)
     * @param {string} signature     value of the "signature" header
     * @returns {boolean}
     */
    verifyWebhookSignature(rawBody, signature) {
        if (!this.secretKey || !signature || !rawBody) return false;
        const computed = crypto
            .createHmac('sha256', this.secretKey)
            .update(rawBody)
            .digest('hex');
        try {
            const a = Buffer.from(signature, 'hex');
            const b = Buffer.from(computed, 'hex');
            return a.length === b.length && crypto.timingSafeEqual(a, b);
        } catch {
            return false;
        }
    }
}

module.exports = ChargilyService;
module.exports.TEST_BASE = TEST_BASE;
module.exports.LIVE_BASE = LIVE_BASE;
