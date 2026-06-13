import { useEffect, useState } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { paymentsApi } from '../../services/api'

type Status = 'pending' | 'paid' | 'failed' | 'canceled' | 'expired'

type Session = {
    id: string
    status: Status
    purpose: 'booking' | 'wallet_recharge'
    paymentMethod: 'cib' | 'edahabia'
    amount: number
    currency: string
    bookingId: string | null
    paidAt: string | null
}

const MAX_ATTEMPTS = 20 // ~60s with 3s interval

const PaymentResult = () => {
    const [params] = useSearchParams()
    const navigate = useNavigate()
    const sessionId = params.get('session')
    const hintedStatus = params.get('status') // "success" | "failure"

    const [session, setSession] = useState<Session | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [attempts, setAttempts] = useState(0)

    useEffect(() => {
        if (!sessionId) {
            setError('Session manquante')
            return
        }

        let cancelled = false
        let timer: any

        const poll = async () => {
            try {
                const { data } = await paymentsApi.getChargilySession(sessionId)
                const s: Session = data?.data || data
                if (cancelled) return
                setSession(s)
                if (s.status === 'pending' && attempts < MAX_ATTEMPTS) {
                    timer = setTimeout(() => setAttempts((a) => a + 1), 3000)
                }
            } catch (e: any) {
                if (cancelled) return
                setError(e.response?.data?.message || 'Impossible de récupérer le statut du paiement')
            }
        }

        poll()
        return () => {
            cancelled = true
            if (timer) clearTimeout(timer)
        }
    }, [sessionId, attempts])

    if (error) {
        return (
            <div className="max-w-lg mx-auto my-20 p-8 bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 text-center">
                <div className="w-16 h-16 bg-red-50 dark:bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4 text-red-500">
                    <span className="material-symbols-outlined text-3xl">error</span>
                </div>
                <h1 className="text-xl font-bold text-slate-900 dark:text-white mb-2">Erreur</h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">{error}</p>
                <button onClick={() => navigate('/passenger/bookings')} className="bg-brand-green text-white px-6 py-3 rounded-full font-bold uppercase tracking-widest text-xs">
                    Retour
                </button>
            </div>
        )
    }

    if (!session || (session.status === 'pending' && attempts < MAX_ATTEMPTS)) {
        return (
            <div className="max-w-lg mx-auto my-20 p-8 bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 text-center">
                <div className="w-12 h-12 border-4 border-brand-green border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                <h1 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
                    Confirmation du paiement...
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                    {hintedStatus === 'success'
                        ? 'Nous finalisons votre transaction avec Chargily. Merci de patienter.'
                        : 'Vérification du statut auprès de Chargily...'}
                </p>
            </div>
        )
    }

    if (session.status === 'paid') {
        return (
            <div className="max-w-lg mx-auto my-20 p-8 bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 text-center">
                <div className="w-16 h-16 bg-green-50 dark:bg-green-500/10 rounded-full flex items-center justify-center mx-auto mb-4 text-green-600">
                    <span className="material-symbols-outlined text-3xl">check_circle</span>
                </div>
                <h1 className="text-xl font-bold text-slate-900 dark:text-white mb-2">Paiement réussi</h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
                    {session.amount} DZD ont été débités via {session.paymentMethod.toUpperCase()}.
                </p>
                <button
                    onClick={() =>
                        navigate(session.purpose === 'booking' ? '/passenger/bookings' : '/passenger/payments')
                    }
                    className="bg-brand-green text-white px-6 py-3 rounded-full font-bold uppercase tracking-widest text-xs"
                >
                    {session.purpose === 'booking' ? 'Voir mes réservations' : 'Voir mon solde'}
                </button>
            </div>
        )
    }

    // failed / canceled / expired (or pending timeout)
    const failureMap: Record<string, string> = {
        failed: 'Le paiement a échoué',
        canceled: 'Paiement annulé',
        expired: 'Session expirée',
        pending: 'Temps d’attente dépassé',
    }
    const message = failureMap[session.status] || 'Paiement non confirmé'

    return (
        <div className="max-w-lg mx-auto my-20 p-8 bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 text-center">
            <div className="w-16 h-16 bg-red-50 dark:bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4 text-red-500">
                <span className="material-symbols-outlined text-3xl">cancel</span>
            </div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white mb-2">{message}</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
                {session.purpose === 'booking'
                    ? 'Votre réservation a été libérée. Vous pouvez réessayer avec un autre moyen de paiement.'
                    : 'Aucun montant n’a été débité.'}
            </p>
            <button
                onClick={() =>
                    navigate(session.purpose === 'booking' ? '/passenger/search' : '/passenger/payments')
                }
                className="bg-brand-green text-white px-6 py-3 rounded-full font-bold uppercase tracking-widest text-xs"
            >
                Retour
            </button>
        </div>
    )
}

export default PaymentResult
