import http from './http'

export type CardType = 'cib' | 'edahabia'

export interface SavedCard {
    id: string
    type: CardType
    lastFour: string
    cardholderName: string
    expiryMonth: number
    expiryYear: number
    isDefault: boolean
    createdAt: string
}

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
    // ── Cards ──────────────────────────────────────────────
    listCards: () => http.get('/payments/methods/cards'),

    addCard: (data: {
        type: CardType
        cardNumber: string
        cardholderName: string
        expiryMonth: number
        expiryYear: number
    }) => http.post('/payments/methods/cards', data),

    deleteCard: (id: string) => http.delete(`/payments/methods/cards/${id}`),

    // ── Wallet ─────────────────────────────────────────────
    getWallet: () => http.get('/payments/wallet'),

    getWalletHistory: (params?: { page?: number; limit?: number }) =>
        http.get('/payments/wallet/history', { params }),

    redeemCode: (code: string) =>
        http.post('/payments/wallet/redeem-code', { code }),

    rechargeWallet: (amount: number, paymentMethodId: string) =>
        http.post('/payments/wallet/recharge', { amount, paymentMethodId }),

    redeemGiftCard: (code: string) =>
        http.post('/payments/redeem-giftcard', { code }),

    // ── Chargily Pay V2 (Edahabia / CIB) ───────────────────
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
