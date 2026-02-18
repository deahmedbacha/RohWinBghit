import { useLocation, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import DateUtil from '../../utils/dateUtil'

const PAYMENT_LABELS: Record<string, string> = {
    cash: 'Espèces',
    cib: 'Carte CIB',
    edahabia: 'Carte Edahabia',
    card: 'Carte Bancaire',
}

const BookingConfirmation = () => {
    const location = useLocation()
    const navigate = useNavigate()
    const [showContent, setShowContent] = useState(false)
    const [showCheckmark, setShowCheckmark] = useState(false)

    const state = location.state as {
        booking?: any
        trip?: any
        seats?: number
        paymentMethod?: string
        totalPrice?: number
        platformFee?: number
        fromCity?: string
        toCity?: string
    } | null

    useEffect(() => {
        // Stagger animations
        const t1 = setTimeout(() => setShowCheckmark(true), 300)
        const t2 = setTimeout(() => setShowContent(true), 800)
        return () => { clearTimeout(t1); clearTimeout(t2) }
    }, [])

    // If no state (direct URL access), redirect
    if (!state?.trip) {
        return (
            <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mb-6">
                    <span className="material-symbols-outlined text-4xl text-slate-400">info</span>
                </div>
                <h2 className="text-xl font-bold text-slate-900 mb-2">Aucune réservation trouvée</h2>
                <p className="text-slate-500 mb-8 text-sm">Cette page n'est accessible qu'après une réservation confirmée.</p>
                <button
                    onClick={() => navigate('/passenger/search')}
                    className="bg-brand-green text-white px-8 py-3 rounded-full font-bold text-xs uppercase tracking-widest hover:bg-brand-dark transition-all"
                >
                    Rechercher un trajet
                </button>
            </div>
        )
    }

    const { booking, trip, seats = 1, paymentMethod = 'cash', totalPrice = 0, platformFee = 0, fromCity, toCity } = state
    const bookingRef = booking?.id ? `RWB-${String(booking.id).padStart(6, '0')}` : `RWB-${Date.now().toString(36).toUpperCase()}`

    return (
        <div className="max-w-3xl mx-auto pb-20 font-sans text-slate-800">

            {/* Success Animation */}
            <div className="flex flex-col items-center pt-8 pb-12">
                {/* Animated checkmark circle */}
                <div className={`relative mb-8 transition-all duration-700 ${showCheckmark ? 'scale-100 opacity-100' : 'scale-50 opacity-0'}`}>
                    <div className="w-28 h-28 rounded-full bg-gradient-to-br from-green-400 to-brand-green flex items-center justify-center shadow-2xl shadow-green-500/30">
                        <span className="material-symbols-outlined text-white text-6xl font-black">check</span>
                    </div>
                    {/* Pulse rings */}
                    <div className="absolute inset-0 rounded-full border-4 border-green-300 animate-ping opacity-20"></div>
                    <div className="absolute -inset-3 rounded-full border-2 border-green-200 animate-pulse opacity-30"></div>
                </div>

                <h1 className={`text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight text-center mb-3 transition-all duration-700 delay-100 ${showCheckmark ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}`}>
                    Réservation <span className="text-brand-green">confirmée !</span>
                </h1>
                <p className={`text-slate-500 font-medium text-center max-w-md transition-all duration-700 delay-200 ${showCheckmark ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}`}>
                    Votre place est réservée. Vous recevrez une notification de rappel avant le départ.
                </p>
            </div>

            {/* Main Content */}
            <div className={`space-y-6 transition-all duration-700 delay-300 ${showContent ? 'translate-y-0 opacity-100' : 'translate-y-8 opacity-0'}`}>

                {/* Booking Reference Card */}
                <div className="bg-gradient-to-br from-slate-900 to-slate-800 rounded-3xl p-8 text-center relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-brand-green via-brand-green to-transparent"></div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.3em] mb-3">RÉFÉRENCE DE RÉSERVATION</p>
                    <p className="text-3xl font-black text-white tracking-wider font-mono">{bookingRef}</p>
                    <p className="text-[10px] text-slate-500 mt-3 font-medium">Conservez ce numéro pour le suivi de votre trajet</p>
                </div>

                {/* Trip Summary */}
                <div className="bg-white rounded-3xl border border-slate-100 p-8 shadow-[0_4px_20px_rgb(0,0,0,0.03)]">
                    <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-6 flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-brand-green/10 flex items-center justify-center">
                            <span className="material-symbols-outlined text-brand-green text-sm">route</span>
                        </span>
                        Résumé du trajet
                    </h3>

                    <div className="flex items-stretch gap-6">
                        <div className="flex flex-col items-center py-1">
                            <div className="w-3.5 h-3.5 rounded-full border-[3px] border-brand-green bg-white shadow-md"></div>
                            <div className="w-0.5 flex-1 bg-gradient-to-b from-brand-green/40 to-brand-orange/40 my-2"></div>
                            <div className="w-3.5 h-3.5 rounded-full border-[3px] border-brand-orange bg-white shadow-md"></div>
                        </div>
                        <div className="flex-1 space-y-8">
                            <div className="flex justify-between items-start">
                                <div>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">DÉPART</p>
                                    <p className="text-lg font-extrabold text-slate-900 tracking-tight">{fromCity || '---'}</p>
                                </div>
                                <div className="text-right">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">
                                        {trip.departure_time ? DateUtil.getTripDateDisplay(trip.departure_time) : '---'}
                                    </p>
                                    <p className="text-lg font-extrabold text-brand-green tracking-tight">
                                        {trip.departure_time ? DateUtil.formatTime(trip.departure_time) : '--:--'}
                                    </p>
                                </div>
                            </div>
                            <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">ARRIVÉE</p>
                                <p className="text-lg font-extrabold text-slate-900 tracking-tight">{toCity || '---'}</p>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-3 gap-4 mt-8 pt-6 border-t border-slate-100">
                        <div className="text-center p-3 bg-slate-50 rounded-2xl">
                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Passagers</p>
                            <p className="text-lg font-extrabold text-slate-900">{seats}</p>
                        </div>
                        <div className="text-center p-3 bg-slate-50 rounded-2xl">
                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Paiement</p>
                            <p className="text-sm font-extrabold text-slate-900">{PAYMENT_LABELS[paymentMethod] || paymentMethod}</p>
                        </div>
                        <div className="text-center p-3 bg-brand-green/5 rounded-2xl border border-brand-green/10">
                            <p className="text-[9px] font-bold text-brand-green uppercase tracking-widest mb-1">Total</p>
                            <p className="text-lg font-extrabold text-brand-green">{totalPrice.toLocaleString()} <span className="text-xs">DA</span></p>
                        </div>
                    </div>
                </div>

                {/* Driver Info Card */}
                {trip.driver_name && (
                    <div className="bg-white rounded-3xl border border-slate-100 p-8 shadow-[0_4px_20px_rgb(0,0,0,0.03)]">
                        <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-6 flex items-center gap-2">
                            <span className="w-6 h-6 rounded-full bg-blue-50 flex items-center justify-center">
                                <span className="material-symbols-outlined text-blue-500 text-sm">person</span>
                            </span>
                            Votre conducteur
                        </h3>
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4">
                                <div className="relative">
                                    <img
                                        alt={trip.driver_name}
                                        className="w-16 h-16 rounded-2xl object-cover border-2 border-white shadow-lg"
                                        src={trip.driver_avatar || `https://ui-avatars.com/api/?name=${trip.driver_name}&background=random`}
                                    />
                                    <div className="absolute -bottom-1 -right-1 bg-brand-green text-white rounded-full p-[3px] border-2 border-white shadow-sm">
                                        <span className="material-symbols-outlined text-[10px] font-bold block">check</span>
                                    </div>
                                </div>
                                <div>
                                    <p className="font-bold text-slate-900 text-lg">{trip.driver_name}</p>
                                    <div className="flex items-center gap-2 mt-1">
                                        <div className="flex items-center gap-1">
                                            <span className="material-symbols-outlined text-yellow-400 text-sm fill-1">star</span>
                                            <span className="font-bold text-slate-800 text-sm">
                                                {trip.driver_rating ? Number(trip.driver_rating).toFixed(1) : 'Nouveau'}
                                            </span>
                                        </div>
                                        <span className="text-slate-300">•</span>
                                        <span className="text-xs font-bold text-slate-500 flex items-center gap-1">
                                            <span className="material-symbols-outlined text-brand-green text-sm">verified_user</span>
                                            Vérifié
                                        </span>
                                    </div>
                                </div>
                            </div>
                            <button
                                onClick={() => navigate(`/passenger/messages/${trip.driver_id}`)}
                                className="flex items-center gap-2 px-5 py-3 bg-slate-900 text-white rounded-2xl font-bold text-xs uppercase tracking-widest hover:bg-brand-green transition-all shadow-lg"
                            >
                                <span className="material-symbols-outlined text-lg">chat_bubble</span>
                                Contacter
                            </button>
                        </div>
                    </div>
                )}

                {/* Payment Receipt */}
                <div className="bg-white rounded-3xl border border-slate-100 p-8 shadow-[0_4px_20px_rgb(0,0,0,0.03)]">
                    <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-6 flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-amber-50 flex items-center justify-center">
                            <span className="material-symbols-outlined text-amber-500 text-sm">receipt_long</span>
                        </span>
                        Détail du paiement
                    </h3>
                    <div className="space-y-4">
                        <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-500 font-medium">Prix par place</span>
                            <span className="font-bold text-slate-900">{trip.price_per_seat?.toLocaleString() || '---'} DA</span>
                        </div>
                        <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-500 font-medium">Nombre de places</span>
                            <span className="font-bold text-slate-900">× {seats}</span>
                        </div>
                        {platformFee > 0 && (
                            <div className="flex justify-between items-center text-sm">
                                <span className="text-slate-500 font-medium">Frais de service (5%)</span>
                                <span className="font-bold text-slate-400">{platformFee.toLocaleString()} DA</span>
                            </div>
                        )}
                        <div className="pt-4 border-t border-slate-100 flex justify-between items-center">
                            <span className="font-bold text-slate-900">Total payé</span>
                            <span className="text-2xl font-extrabold text-brand-green">{totalPrice.toLocaleString()} <span className="text-xs font-bold text-slate-500">DA</span></span>
                        </div>
                        <div className="flex justify-between items-center text-sm pt-2">
                            <span className="text-slate-500 font-medium">Méthode de paiement</span>
                            <span className="font-bold text-slate-900 flex items-center gap-2">
                                <span className="material-symbols-outlined text-sm text-brand-green">check_circle</span>
                                {PAYMENT_LABELS[paymentMethod] || paymentMethod}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Important Info */}
                <div className="bg-blue-50 rounded-3xl p-6 border border-blue-100">
                    <div className="flex items-start gap-4">
                        <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center shrink-0">
                            <span className="material-symbols-outlined text-blue-600 font-black">info</span>
                        </div>
                        <div className="space-y-2">
                            <p className="text-sm font-bold text-blue-900">Informations importantes</p>
                            <ul className="text-xs text-blue-700/80 font-medium space-y-1.5 leading-relaxed">
                                <li className="flex items-start gap-2">
                                    <span className="material-symbols-outlined text-sm text-blue-500 mt-0.5 shrink-0">schedule</span>
                                    Présentez-vous au point de rencontre 5 minutes avant le départ
                                </li>
                                <li className="flex items-start gap-2">
                                    <span className="material-symbols-outlined text-sm text-blue-500 mt-0.5 shrink-0">chat_bubble</span>
                                    Contactez le conducteur si vous avez des questions sur le point de rencontre
                                </li>
                                <li className="flex items-start gap-2">
                                    <span className="material-symbols-outlined text-sm text-blue-500 mt-0.5 shrink-0">cancel</span>
                                    Annulation gratuite jusqu'à 2h avant le départ
                                </li>
                            </ul>
                        </div>
                    </div>
                </div>

                {/* Action Buttons */}
                <div className="grid sm:grid-cols-2 gap-4 pt-4">
                    <button
                        onClick={() => navigate('/passenger/bookings')}
                        className="flex items-center justify-center gap-3 py-4 bg-slate-900 text-white rounded-2xl font-bold text-xs uppercase tracking-widest hover:bg-brand-green transition-all shadow-xl shadow-slate-900/10"
                    >
                        <span className="material-symbols-outlined text-lg">confirmation_number</span>
                        Voir mes réservations
                    </button>
                    <button
                        onClick={() => navigate('/passenger/search')}
                        className="flex items-center justify-center gap-3 py-4 bg-white text-slate-900 rounded-2xl font-bold text-xs uppercase tracking-widest border-2 border-slate-100 hover:border-brand-green hover:text-brand-green transition-all"
                    >
                        <span className="material-symbols-outlined text-lg">search</span>
                        Chercher un autre trajet
                    </button>
                </div>
            </div>
        </div>
    )
}

export default BookingConfirmation
