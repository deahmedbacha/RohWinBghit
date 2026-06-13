import { useSearchParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { tripsApi, bookingsApi, wilayasApi, paymentsApi } from '../../services/api'
import DateUtil from '../../utils/dateUtil'
import toast from 'react-hot-toast'
import { useState } from 'react'
import { useAuthStore } from '../../store/authStore'

type PaymentMethodType = 'cash' | 'cib' | 'edahabia' | 'wallet'

const PAYMENT_METHODS: { id: PaymentMethodType; label: string; desc: string; icon: string; badge?: string }[] = [
    { id: 'cash', label: 'Espèces', desc: 'Paiement direct au conducteur', icon: 'payments' },
    { id: 'wallet', label: 'Portefeuille', desc: 'Payer avec le solde de votre compte', icon: 'account_balance_wallet', badge: 'Solde' },
    { id: 'cib', label: 'Carte CIB', desc: 'Carte interbancaire algérienne', icon: 'credit_card', badge: 'CIB' },
    { id: 'edahabia', label: 'Edahabia', desc: 'Carte Edahabia — Algérie Poste', icon: 'account_balance', badge: 'الذهبية' },
]

const BookingCheckout = () => {
    const [searchParams] = useSearchParams()
    const navigate = useNavigate()
    const { user, setUser } = useAuthStore()
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('cash')

    const tripId = searchParams.get('tripId')
    const seats = Number(searchParams.get('seats') || '1')

    const { data: trip, isLoading: tripLoading, error: tripError } = useQuery({
        queryKey: ['trip', tripId],
        queryFn: async () => {
            const response = await tripsApi.getById(tripId!)
            return response.data.data
        },
        enabled: !!tripId,
    })

    const { data: wilayas } = useQuery({
        queryKey: ['wilayas'],
        queryFn: async () => {
            const response = await wilayasApi.getAll()
            return response.data.data
        },
    })

    const getWilayaName = (code: string | number | null) => {
        if (!code) return '---'
        return wilayas?.find((w: any) => w.code === parseInt(code.toString()))?.name || code
    }

    const pricePerSeat = trip ? (trip.pricing?.perSeat ? parseFloat(trip.pricing.perSeat) : trip.price_per_seat) : 0;
    const platformFee = Math.round(pricePerSeat * seats * 0.05)
    const totalPrice = pricePerSeat * seats

    const handleConfirmBooking = async () => {
        if (!trip) return;
        setIsSubmitting(true)

        if (paymentMethod === 'wallet' && ((user as any)?.walletBalance || (user as any)?.wallet_balance || 0) < totalPrice) {
            toast.error('Solde insuffisant pour effectuer cette réservation.');
            setIsSubmitting(false)
            return;
        }

        try {
            const response = await bookingsApi.create({
                trip_id: trip.id,
                num_seats: seats,
                total_price: totalPrice,
                payment_method: paymentMethod
            })
            const bookingData = response.data?.data || response.data

            // CIB / Edahabia → create a Chargily hosted checkout and redirect
            if (paymentMethod === 'cib' || paymentMethod === 'edahabia') {
                const loadingToast = toast.loading('Redirection vers le paiement sécurisé...')
                try {
                    const chargilyRes = await paymentsApi.createChargilyCheckout({
                        purpose: 'booking',
                        paymentMethod,
                        bookingId: bookingData.id,
                    })
                    const checkoutUrl = chargilyRes.data?.data?.checkoutUrl || chargilyRes.data?.checkoutUrl
                    if (!checkoutUrl) throw new Error('URL de paiement manquante')
                    toast.success('Redirection en cours...', { id: loadingToast })
                    window.location.href = checkoutUrl
                    return
                } catch (err: any) {
                    toast.error(err.response?.data?.message || 'Erreur lors de la création du paiement', { id: loadingToast })
                    setIsSubmitting(false)
                    return
                }
            }

            // Optimistically update wallet if it was a wallet transaction
            if (paymentMethod === 'wallet' && user) {
                const currentBalance = parseFloat((user as any)?.walletBalance || (user as any)?.wallet_balance || '0');
                if (currentBalance >= totalPrice) {
                    setUser({ ...user, walletBalance: currentBalance - totalPrice, wallet_balance: currentBalance - totalPrice } as any);
                }
            }

            toast.success('Réservation confirmée !')
            navigate('/passenger/booking/confirmation', {
                state: {
                    booking: bookingData,
                    trip,
                    seats,
                    paymentMethod,
                    totalPrice,
                    platformFee,
                    fromCity: trip.from?.city || getWilayaName(trip.from?.wilayaId),
                    toCity: trip.to?.city || getWilayaName(trip.to?.wilayaId),
                }
            })
        } catch (error: any) {
            toast.error(error.response?.data?.message || 'Erreur lors de la réservation')
        } finally {
            setIsSubmitting(false)
        }
    }

    if (tripLoading) return (
        <div className="flex flex-col items-center justify-center p-20 space-y-4 min-h-[50vh]">
            <div className="w-12 h-12 border-4 border-brand-green border-t-transparent rounded-full animate-spin"></div>
            <p className="text-brand-green font-bold uppercase tracking-widest animate-pulse">Initialisation de la transaction...</p>
        </div>
    )

    if (tripError || !trip) return (
        <div className="text-center py-20 bg-white dark:bg-slate-900 rounded-[3rem] border border-slate-100 dark:border-slate-800 max-w-2xl mx-auto shadow-sm transition-colors duration-200">
            <div className="w-20 h-20 bg-red-50 dark:bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-6 border border-red-100 dark:border-red-500/20 text-red-500">
                <span className="material-symbols-outlined text-4xl">error</span>
            </div>
            <p className="text-slate-900 dark:text-white font-extrabold italic uppercase tracking-widest text-xl mb-2">Trajet Introuvable</p>
            <p className="text-slate-500 dark:text-slate-400 mb-8 px-10 text-sm font-medium">Nous ne parvenons pas à récupérer les informations de ce trajet. Il a peut-être été supprimé ou est complet.</p>
            <button onClick={() => navigate('/passenger/search')} className="bg-brand-green text-white px-8 py-3 rounded-full font-bold uppercase tracking-widest text-xs hover:bg-brand-dark transition-all shadow-xl shadow-brand-green/20">Retourner à la recherche</button>
        </div>
    )

    // Compute Departure full Date Object to add duration tracking
    let departureDateObj = new Date();
    if (trip.departure?.date && trip.departure?.time) {
        departureDateObj = new Date(`${trip.departure.date}T${trip.departure.time}`);
    } else if (trip.departure_time) {
        departureDateObj = new Date(trip.departure_time);
    }
    
    // Arrival Time calculation based on duration if present
    const durationMins = trip.distance?.durationMinutes || trip.duration_minutes || 0;
    const arrivalDateObj = new Date(departureDateObj.getTime() + durationMins * 60000);

    const fromCity = trip.from?.city || getWilayaName(trip.from?.wilayaId);
    const toCity = trip.to?.city || getWilayaName(trip.to?.wilayaId);

    const walletBalance = parseFloat((user as any)?.walletBalance || (user as any)?.wallet_balance || '0');

    return (
        <div className="max-w-5xl mx-auto animate-fade-in-up pb-20 font-sans text-slate-800 dark:text-white transition-colors duration-200">
            <div className="flex items-center justify-between mb-8">
                <button
                    onClick={() => navigate(-1)}
                    className="flex items-center gap-2 text-slate-500 dark:text-slate-400 hover:text-brand-green dark:hover:text-brand-green transition-all font-bold text-xs uppercase tracking-widest group"
                >
                    <span className="material-symbols-outlined text-lg group-hover:-translate-x-1 transition-transform">arrow_back</span>
                    Retour au trajet
                </button>
                <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-brand-green animate-pulse"></span>
                    <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Transaction Sécurisée</span>
                </div>
            </div>

            <div className="grid lg:grid-cols-[1fr,360px] gap-8">
                <div className="space-y-8">
                    {/* Booking Summary - Premium Card */}
                    <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-100 dark:border-slate-800 p-8 shadow-sm dark:shadow-none overflow-hidden relative transition-colors duration-200">
                        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white mb-8 tracking-tight italic">
                            Confirmez votre <span className="text-brand-green">réservation</span>
                        </h1>

                        <div className="space-y-10 relative z-10">
                            {/* Trip Dynamic Map-like visualization */}
                            <div className="flex items-stretch gap-6">
                                <div className="flex flex-col items-center py-1">
                                    <div className="w-4 h-4 rounded-full border-4 border-brand-green bg-white dark:bg-slate-900 shadow-lg shadow-brand-green/20 z-10"></div>
                                    <div className="w-0.5 flex-1 bg-gradient-to-b from-brand-green via-brand-green/50 to-transparent my-2"></div>
                                    <div className="w-4 h-4 rounded-full border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 z-10"></div>
                                </div>

                                <div className="flex-1 space-y-8">
                                    <div className="flex justify-between items-start">
                                        <div>
                                            <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none mb-2">DÉPART</p>
                                            <p className="text-xl font-extrabold text-slate-900 dark:text-white italic tracking-tight">{fromCity}</p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none mb-2">{DateUtil.getTripDateDisplay(departureDateObj)}</p>
                                            <p className="text-xl font-extrabold text-brand-green italic tracking-tight leading-none">{DateUtil.formatTime(departureDateObj)}</p>
                                        </div>
                                    </div>

                                    <div className="flex justify-between items-end border-t border-slate-100 dark:border-slate-800 pt-6 mt-2 relative">
                                        <div className="absolute top-0 left-12 transform -translate-x-1/2 -translate-y-1/2 bg-white dark:bg-slate-900 px-3 flex items-center gap-1.5 text-slate-400 dark:text-slate-500 text-[10px] font-bold uppercase tracking-widest border border-slate-100 dark:border-slate-800 rounded-full py-1">
                                            <span className="material-symbols-outlined text-xs">directions_car</span>
                                            {durationMins > 0 ? `${Math.floor(durationMins / 60)}h ${durationMins % 60}min` : 'Trajet direct'}
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none mb-2 mt-4">ARRIVÉE</p>
                                            <p className="text-xl font-extrabold text-slate-900 dark:text-white italic tracking-tight">{toCity}</p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none mb-2 mt-4">{DateUtil.isTomorrow(arrivalDateObj) ? 'Demain' : "Aujourd'hui"}</p>
                                            <p className="text-xl font-extrabold text-slate-900 dark:text-white italic tracking-tight leading-none">{DateUtil.formatTime(arrivalDateObj)}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-8 pt-6 border-t border-slate-100 dark:border-slate-800">
                                <div>
                                    <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-3">PASSAGERS</p>
                                    <div className="flex items-center gap-3 text-slate-900 dark:text-white">
                                        <div className="w-10 h-10 bg-brand-green/10 dark:bg-brand-green/20 rounded-xl flex items-center justify-center">
                                            <span className="material-symbols-outlined text-brand-green font-black">group</span>
                                        </div>
                                        <span className="text-lg font-extrabold italic">{seats} {seats > 1 ? 'personnes' : 'personne'}</span>
                                    </div>
                                </div>
                                <div>
                                    <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-3">PRIX TOTAL</p>
                                    <div className="flex items-center gap-3 text-slate-900 dark:text-white">
                                        <div className="w-10 h-10 bg-brand-green/10 dark:bg-brand-green/20 rounded-xl flex items-center justify-center">
                                            <span className="material-symbols-outlined text-brand-green font-black">payments</span>
                                        </div>
                                        <span className="text-xl font-extrabold italic">{totalPrice.toLocaleString()} DZD</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Payment Methods */}
                    <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-100 dark:border-slate-800 p-8 shadow-sm dark:shadow-none transition-colors duration-200">
                        <h3 className="text-lg font-extrabold text-slate-900 dark:text-white mb-6 italic uppercase tracking-tight">Mode de <span className="text-brand-green">paiement</span></h3>
                        <div className="grid gap-4">
                            {PAYMENT_METHODS.map((method) => {
                                const isWallet = method.id === 'wallet';
                                const disabledWallet = isWallet && walletBalance < totalPrice;
                                
                                return (
                                <button
                                    key={method.id}
                                    onClick={() => setPaymentMethod(method.id)}
                                    disabled={disabledWallet}
                                    className={`flex items-center gap-5 p-5 rounded-[1.5rem] border-2 transition-all text-left relative overflow-hidden group 
                                        ${disabledWallet ? 'opacity-50 cursor-not-allowed grayscale' : ''}
                                        ${paymentMethod === method.id
                                        ? 'bg-brand-green border-brand-green'
                                        : 'bg-slate-50 dark:bg-slate-900/50 border-transparent hover:border-slate-200 dark:hover:border-slate-700'}`}
                                >
                                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all shrink-0 shadow-sm ${paymentMethod === method.id ? 'bg-white text-brand-green' : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-100 dark:border-slate-700'}`}>
                                        <span className="material-symbols-outlined font-black">{method.icon}</span>
                                    </div>
                                    <div className="flex-1">
                                        <div className="flex items-center gap-2">
                                            <p className={`font-black uppercase text-[11px] tracking-widest ${paymentMethod === method.id ? 'text-white' : 'text-slate-900 dark:text-white'}`}>{method.label}</p>
                                            {method.badge && (
                                                <span className={`px-2 py-0.5 rounded-md text-[9px] font-black tracking-wider ${paymentMethod === method.id ? 'bg-white/20 text-white' : 'bg-brand-green/10 dark:bg-brand-green/20 text-brand-green'}`}>
                                                    {isWallet ? `${walletBalance.toLocaleString()} DZD` : method.badge}
                                                </span>
                                            )}
                                        </div>
                                        <p className={`text-[10px] font-bold mt-1 ${paymentMethod === method.id ? 'text-white/80' : 'text-slate-500 dark:text-slate-400'}`}>
                                            {disabledWallet ? 'Solde insuffisant' : method.desc}
                                        </p>
                                    </div>
                                    {paymentMethod === method.id && <span className="material-symbols-outlined text-white font-black shrink-0">check_circle</span>}
                                </button>
                            )})}
                        </div>
                    </div>
                </div>

                <aside className="space-y-6">
                    {/* Modern Split Design Summary Card */}
                    <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-xl dark:shadow-none overflow-hidden transition-colors duration-200">
                        {/* Header green section */}
                        <div className="bg-brand-green p-8 text-center relative overflow-hidden">
                            {/* Abstract decorative elements */}
                            <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2"></div>
                            <div className="absolute bottom-0 left-0 w-24 h-24 bg-black/5 rounded-full blur-xl translate-y-1/2 -translate-x-1/2"></div>

                            <span className="relative z-10 text-[10px] font-bold text-white/80 uppercase tracking-[0.2em] mb-2 block">PRIX TOTAL</span>
                            <span className="relative z-10 text-4xl font-extrabold text-white tracking-tight italic">
                                {totalPrice.toLocaleString()} <span className="text-sm font-bold uppercase tracking-widest not-italic">DA</span>
                            </span>
                        </div>

                        {/* Breakdown section */}
                        <div className="p-8 space-y-5">
                            <div className="flex justify-between items-center text-[11px] font-bold uppercase tracking-widest">
                                <span className="text-slate-500 dark:text-slate-400">Prix par place</span>
                                <span className="text-slate-900 dark:text-white">{pricePerSeat.toLocaleString()} DA</span>
                            </div>
                            <div className="flex justify-between items-center text-[11px] font-bold uppercase tracking-widest">
                                <span className="text-slate-500 dark:text-slate-400">Passagers</span>
                                <span className="text-slate-900 dark:text-white">× {seats}</span>
                            </div>
                            <div className="flex justify-between items-center text-[11px] font-bold uppercase tracking-widest">
                                <span className="text-slate-500 dark:text-slate-400">Frais de service (5%)</span>
                                <span className="text-slate-500 dark:text-slate-400">{platformFee.toLocaleString()} DA</span>
                            </div>
                            <div className="flex justify-between items-center text-[11px] font-bold uppercase tracking-widest pt-5 border-t border-slate-100 dark:border-slate-800">
                                <span className="text-slate-500 dark:text-slate-400">Total</span>
                                <span className="text-slate-900 dark:text-white">{totalPrice.toLocaleString()} DA</span>
                            </div>

                            <button
                                onClick={handleConfirmBooking}
                                disabled={isSubmitting || (paymentMethod === 'wallet' && walletBalance < totalPrice)}
                                className="w-full py-4 mt-4 bg-brand-green text-white rounded-xl font-bold text-xs uppercase tracking-[0.2em] hover:scale-[1.02] active:scale-95 transition-all shadow-lg shadow-brand-green/20 disabled:opacity-50 disabled:grayscale disabled:hover:scale-100"
                            >
                                {isSubmitting ? 'Traitement...' : 'Demande de réservation'}
                            </button>
                        </div>
                    </div>

                    {/* Security Info */}
                    <div className="bg-brand-green/5 dark:bg-brand-green/10 rounded-[1.5rem] p-6 border border-brand-green/10 dark:border-brand-green/20">
                        <div className="flex items-start gap-4">
                            <div className="w-10 h-10 bg-brand-green/10 dark:bg-brand-green/20 rounded-xl flex items-center justify-center shrink-0">
                                <span className="material-symbols-outlined text-brand-green font-black">verified_user</span>
                            </div>
                            <div>
                                <p className="text-[10px] font-bold text-brand-green uppercase tracking-[0.2em] mb-1">Protection Garantie</p>
                                <p className="text-[10px] text-brand-green/80 dark:text-brand-green/70 font-bold leading-relaxed">
                                    Vos fonds sont sécurisés jusqu'à la fin du voyage. Service client disponible 24/7.
                                </p>
                            </div>
                        </div>
                    </div>
                </aside>
            </div>
        </div>
    )
}

export default BookingCheckout
