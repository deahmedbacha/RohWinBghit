import http from './http'

export interface WalletSummary {
    balance: number
    currency: string
}

export type WalletTransactionType =
    | 'recharge_card'
    | 'recharge_gift'
    | 'booking_debit'
    | 'booking_refund'
    | 'referral_bonus'
    | 'admin_adjustment'

export interface WalletTransaction {
    id: string
    type: WalletTransactionType
    amount: number
    balanceAfter: number
    description?: string | null
    referenceId?: string | null
    referenceType?: string | null
    createdAt: string
}

export const paymentsApi = {
    // ── Wallet ─────────────────────────────────────────────
    getWallet: () => http.get('/payments/wallet'),

    getWalletHistory: (params?: { page?: number; limit?: number }) =>
        http.get('/payments/wallet/history', { params }),

    redeemCode: (code: string) =>
        http.post('/payments/wallet/redeem-code', { code }),

    redeemGiftCard: (code: string) =>
        http.post('/payments/redeem-giftcard', { code }),

    // ── Chargily Pay V2 (Edahabia / CIB) ───────────────────
    // Card details are only ever typed on Chargily's page, never in the app.
    // Crée une session de paiement hébergée et renvoie { sessionId, checkoutUrl }.
    createChargilyCheckout: (data: {
        purpose: 'booking' | 'wallet_recharge'
        paymentMethod: 'edahabia' | 'cib'
        bookingId?: string
        amount?: number
    }) => http.post('/payments/chargily/checkout', data),

    // Statut de la session (le backend réconcilie avec Chargily si encore en attente).
    getChargilySession: (id: string) => http.get(`/payments/chargily/session/${id}`),
}
