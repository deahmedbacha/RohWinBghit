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

    let depTime = new Date();
    if (trip?.departure?.date && trip?.departure?.time) {
        const parsed = new Date(`${trip.departure.date}T${trip.departure.time}`);
        if (!isNaN(parsed.getTime())) depTime = parsed;
    } else if (trip?.departure_time) {
        const parsed = new Date(trip.departure_time);
        if (!isNaN(parsed.getTime())) depTime = parsed;
    }

    const pricePerSeat = parseFloat(trip?.pricing?.perSeat || trip?.price_per_seat || trip?.price || 0);

    const driverName = trip.driver?.fullName || trip.driver?.first_name || trip.driver_name;
    const driverAvatar = trip.driver?.avatarUrl || trip.driver?.avatar_url || trip.driver_avatar;
    const driverId = trip.driver?.id || trip.driver_id;
    const driverRating = trip.driver?.rating || trip.driver_rating;

    return (
        <div className="max-w-3xl mx-auto pb-20 font-sans text-slate-800 dark:text-slate-200">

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

                <h1 className={`text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight text-center mb-3 transition-all duration-700 delay-100 ${showCheckmark ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}`}>
                    Réservation <span className="text-brand-green">confirmée !</span>
                </h1>
                <p className={`text-slate-500 dark:text-slate-400 font-medium text-center max-w-md transition-all duration-700 delay-200 ${showCheckmark ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}`}>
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
                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 p-8 shadow-[0_4px_20px_rgb(0,0,0,0.03)] dark:shadow-none">
                    <h3 className="text-sm font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-6 flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-brand-green/10 flex items-center justify-center">
                            <span className="material-symbols-outlined text-brand-green text-sm">route</span>
                        </span>
                        Résumé du trajet
                    </h3>

                    <div className="flex items-stretch gap-6">
                        <div className="flex flex-col items-center py-1">
                            <div className="w-3.5 h-3.5 rounded-full border-[3px] border-brand-green bg-white dark:bg-slate-900 shadow-md"></div>
                            <div className="w-0.5 flex-1 bg-gradient-to-b from-brand-green/40 to-slate-200 dark:to-slate-700 my-2"></div>
                            <div className="w-3.5 h-3.5 rounded-full border-[3px] border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 shadow-md"></div>
                        </div>
                        <div className="flex-1 space-y-8">
                            <div className="flex justify-between items-start">
                                <div>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">DÉPART</p>
                                    <p className="text-lg font-extrabold text-slate-900 dark:text-white tracking-tight">{fromCity || '---'}</p>
                                </div>
                                <div className="text-right">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">
                                        {DateUtil.getTripDateDisplay(depTime)}
                                    </p>
                                    <p className="text-lg font-extrabold text-brand-green tracking-tight">
                                        {DateUtil.formatTime(depTime)}
                                    </p>
                                </div>
                            </div>
                            <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">ARRIVÉE</p>
                                <p className="text-lg font-extrabold text-slate-900 dark:text-white tracking-tight">{toCity || '---'}</p>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-3 gap-4 mt-8 pt-6 border-t border-slate-100 dark:border-slate-800">
                        <div className="text-center p-3 bg-slate-50 dark:bg-slate-800/50 rounded-2xl">
                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Passagers</p>
                            <p className="text-lg font-extrabold text-slate-900 dark:text-white">{seats}</p>
                        </div>
                        <div className="text-center p-3 bg-slate-50 dark:bg-slate-800/50 rounded-2xl">
                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Paiement</p>
                            <p className="text-sm font-extrabold text-slate-900 dark:text-white">{PAYMENT_LABELS[paymentMethod] || paymentMethod}</p>
                        </div>
                        <div className="text-center p-3 bg-brand-green/5 dark:bg-brand-green/10 rounded-2xl border border-brand-green/10 dark:border-brand-green/20">
                            <p className="text-[9px] font-bold text-brand-green uppercase tracking-widest mb-1">Total</p>
                            <p className="text-lg font-extrabold text-brand-green">{totalPrice.toLocaleString()} <span className="text-xs">DA</span></p>
                        </div>
                    </div>
                </div>

                {/* Driver Info Card */}
                {driverName && (
                    <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 p-8 shadow-[0_4px_20px_rgb(0,0,0,0.03)] dark:shadow-none">
                        <h3 className="text-sm font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-6 flex items-center gap-2">
                            <span className="w-6 h-6 rounded-full bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center">
                                <span className="material-symbols-outlined text-blue-500 text-sm">person</span>
                            </span>
                            Votre conducteur
                        </h3>
                        <div className="flex items-center justify-between gap-4 flex-wrap sm:flex-nowrap">
                            <div className="flex items-center gap-4">
                                <div className="relative">
                                    <img
                                        alt={driverName}
                                        className="w-16 h-16 rounded-2xl object-cover border-2 border-white dark:border-slate-900 shadow-lg"
                                        src={driverAvatar || `https://ui-avatars.com/api/?name=${driverName}&background=random`}
                                    />
                                    <div className="absolute -bottom-1 -right-1 bg-brand-green text-white rounded-full p-[3px] border-2 border-white dark:border-slate-900 shadow-sm">
                                        <span className="material-symbols-outlined text-[10px] font-bold block">check</span>
                                    </div>
                                </div>
                                <div>
                                    <p className="font-bold text-slate-900 dark:text-white text-lg">{driverName}</p>
                                    <div className="flex items-center gap-2 mt-1">
                                        <div className="flex items-center gap-1">
                                            <span className="material-symbols-outlined text-yellow-400 text-sm fill-1">star</span>
                                            <span className="font-bold text-slate-800 dark:text-slate-300 text-sm">
                                                {driverRating ? Number(driverRating).toFixed(1) : 'Nouveau'}
                                            </span>
                                        </div>
                                        <span className="text-slate-300 dark:text-slate-600">•</span>
                                        <span className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                                            <span className="material-symbols-outlined text-brand-green text-sm">verified_user</span>
                                            Vérifié
                                        </span>
                                    </div>
                                </div>
                            </div>
                            {driverId && (
                                <button
                                    onClick={() => navigate(`/passenger/messages/${driverId}`)}
                                    className="flex items-center gap-2 px-5 py-3 bg-slate-900 dark:bg-slate-800 text-white rounded-2xl font-bold text-xs uppercase tracking-widest hover:bg-brand-green dark:hover:bg-brand-green transition-all shadow-lg w-full sm:w-auto mt-4 sm:mt-0 justify-center"
                                >
                                    <span className="material-symbols-outlined text-lg">chat_bubble</span>
                                    Contacter
                                </button>
                            )}
                        </div>
                    </div>
                )}

                {/* Payment Receipt */}
                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 p-8 shadow-[0_4px_20px_rgb(0,0,0,0.03)] dark:shadow-none">
                    <h3 className="text-sm font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-6 flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-amber-50 dark:bg-amber-900/20 flex items-center justify-center">
                            <span className="material-symbols-outlined text-amber-500 text-sm">receipt_long</span>
                        </span>
                        Détail du paiement
                    </h3>
                    <div className="space-y-4">
                        <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-500 dark:text-slate-400 font-medium">Prix par place</span>
                            <span className="font-bold text-slate-900 dark:text-white">{pricePerSeat.toLocaleString() || '---'} DA</span>
                        </div>
                        <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-500 dark:text-slate-400 font-medium">Nombre de places</span>
                            <span className="font-bold text-slate-900 dark:text-white">× {seats}</span>
                        </div>
                        {platformFee > 0 && (
                            <div className="flex justify-between items-center text-sm">
                                <span className="text-slate-500 dark:text-slate-400 font-medium">Frais de service (5%)</span>
                                <span className="font-bold text-slate-400 dark:text-slate-500">{platformFee.toLocaleString()} DA</span>
                            </div>
                        )}
                        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center">
                            <span className="font-bold text-slate-900 dark:text-white">Total payé</span>
                            <span className="text-2xl font-extrabold text-brand-green">{totalPrice.toLocaleString()} <span className="text-xs font-bold text-slate-500 dark:text-slate-400">DA</span></span>
                        </div>
                        <div className="flex justify-between items-center text-sm pt-2">
                            <span className="text-slate-500 dark:text-slate-400 font-medium">Méthode de paiement</span>
                            <span className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                <span className="material-symbols-outlined text-sm text-brand-green">check_circle</span>
                                {PAYMENT_LABELS[paymentMethod] || paymentMethod}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Important Info */}
                <div className="bg-blue-50 dark:bg-slate-800/50 rounded-3xl p-6 border border-blue-100 dark:border-slate-800">
                    <div className="flex items-start gap-4">
                        <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/40 rounded-xl flex items-center justify-center shrink-0">
                            <span className="material-symbols-outlined text-blue-600 dark:text-blue-400 font-black">info</span>
                        </div>
                        <div className="space-y-2">
                            <p className="text-sm font-bold text-blue-900 dark:text-white">Informations importantes</p>
                            <ul className="text-xs text-blue-700/80 dark:text-slate-400 font-medium space-y-1.5 leading-relaxed">
                                <li className="flex items-start gap-2">
                                    <span className="material-symbols-outlined text-sm text-blue-500 dark:text-blue-400 mt-0.5 shrink-0">schedule</span>
                                    Présentez-vous au point de rencontre 5 minutes avant le départ
                                </li>
                                <li className="flex items-start gap-2">
                                    <span className="material-symbols-outlined text-sm text-blue-500 dark:text-blue-400 mt-0.5 shrink-0">chat_bubble</span>
                                    Contactez le conducteur si vous avez des questions sur le point de rencontre
                                </li>
                                <li className="flex items-start gap-2">
                                    <span className="material-symbols-outlined text-sm text-blue-500 dark:text-blue-400 mt-0.5 shrink-0">cancel</span>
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
                        className="flex items-center justify-center gap-3 py-4 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-2xl font-bold text-xs uppercase tracking-widest hover:bg-brand-green dark:hover:bg-brand-green dark:hover:text-white transition-all shadow-xl shadow-slate-900/10 dark:shadow-none"
                    >
                        <span className="material-symbols-outlined text-lg">confirmation_number</span>
                        Voir mes réservations
                    </button>
                    <button
                        onClick={() => navigate('/passenger/search')}
                        className="flex items-center justify-center gap-3 py-4 bg-white dark:bg-slate-900 text-slate-900 dark:text-white rounded-2xl font-bold text-xs uppercase tracking-widest border-2 border-slate-100 dark:border-slate-800 hover:border-brand-green dark:hover:border-brand-green hover:text-brand-green dark:hover:text-brand-green transition-all"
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
