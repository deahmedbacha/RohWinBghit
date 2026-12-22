/**
 * Chargily Pay V2 — flux de paiement hébergé (Edahabia / CIB).
 *
 * Étapes :
 *   1. createChargilyCheckout → { sessionId, checkoutUrl }
 *   2. ouverture de checkoutUrl dans le navigateur système (l'utilisateur saisit
 *      sa carte sur la page sécurisée Chargily)
 *   3. au retour dans l'app (AppState 'active'), on interroge la session : le
 *      backend réconcilie le statut directement auprès de Chargily (indispensable
 *      en test où le webhook ne peut pas atteindre le serveur local).
 *
 * N'utilise QUE des API React Native natives (Linking, AppState) — aucun module
 * natif Expo additionnel, donc aucun rebuild du dev client nécessaire.
 *
 * Retour : 'paid' | 'failed' | 'canceled' | 'expired' | 'pending'
 */
import { Linking, AppState, AppStateStatus } from 'react-native'
import { paymentsApi } from './payments.service'

export type ChargilyStatus = 'paid' | 'failed' | 'canceled' | 'expired' | 'pending'

interface RunParams {
    purpose: 'booking' | 'wallet_recharge'
    paymentMethod: 'edahabia' | 'cib'
    bookingId?: string
    amount?: number
}

// Chargily's own hosts. Matched on the raw string: whatever follows the host
// must be a port-less path, so "https://pay.chargily.net@evil.dz" is refused.
const CHARGILY_URL = /^https:\/\/(?:pay\.chargily\.net|(?:[a-z0-9-]+\.)+chargily\.(?:com|dz))(?:[/?#]|$)/i

export const isChargilyUrl = (url: unknown): url is string =>
    typeof url === 'string' && CHARGILY_URL.test(url)

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function runChargilyCheckout(params: RunParams): Promise<{ status: ChargilyStatus; sessionId: string }> {
    // 1. Créer la session de paiement côté serveur
    const res = await paymentsApi.createChargilyCheckout(params)
    const { sessionId, checkoutUrl } = res.data.data
    if (!isChargilyUrl(checkoutUrl)) throw new Error('URL de paiement invalide')

    const pollOnce = async (): Promise<ChargilyStatus> => {
        try {
            const s = await paymentsApi.getChargilySession(sessionId)
            return s.data.data.status as ChargilyStatus
        } catch {
            return 'pending'
        }
    }

    return new Promise((resolve) => {
        let settled = false
        let handledReturn = false

        const settle = (status: ChargilyStatus) => {
            if (settled) return
            settled = true
            clearTimeout(hardTimer)
            sub.remove()
            resolve({ status, sessionId })
        }

        // Quand l'app revient au premier plan (après le navigateur), on sonde la
        // session quelques fois (le statut Chargily peut mettre 1-2 s à se figer).
        const onChange = async (next: AppStateStatus) => {
            if (next !== 'active' || handledReturn) return
            handledReturn = true
            for (let i = 0; i < 4 && !settled; i++) {
                const st = await pollOnce()
                if (st !== 'pending') return settle(st)
                if (i < 3) await sleep(1500)
            }
            if (!settled) settle('pending')
        }

        const sub = AppState.addEventListener('change', onChange)
        // Filet de sécurité si l'évènement de retour n'arrive jamais.
        const hardTimer = setTimeout(() => settle('pending'), 90_000)

        // 2. Ouvrir la page de paiement Chargily dans le navigateur système.
        Linking.openURL(checkoutUrl).catch(() => settle('pending'))
    })
}
