import { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { tripsApi, reviewsApi, bookingsApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { WILAYAS_STR } from '../../constants/wilayas';
import { cn } from '@/utils/cn';

const TripDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { isAuthenticated, user } = useAuthStore();
    const [seats, setSeats] = useState(1);

    const { data: trip, isLoading } = useQuery({
        queryKey: ['trip-details', id],
        queryFn: async () => { const r = await tripsApi.getById(id as string); return r.data.data; }
    });

    const { data: reviews } = useQuery({
        queryKey: ['reviews', trip?.driver_id],
        enabled: !!trip?.driver_id,
        queryFn: async () => { const r = await reviewsApi.getByUser(trip.driver_id); return r.data.data; }
    });

    const { data: myBookings = [] } = useQuery({
        queryKey: ['my-bookings-check', id],
        enabled: isAuthenticated && !!id,
        queryFn: async () => { const r = await bookingsApi.getMyBookings(); return r.data.data || []; }
    });
    const existingBooking = myBookings.find(
        (b: any) => String(b.trip_id) === String(id) && ['pending', 'confirmed', 'active'].includes(b.status)
    );

    const handleBooking = () => {
        if (!isAuthenticated) { navigate('/login', { state: { from: `/trips/${id}` } }); return; }
        navigate(`/passenger/booking/checkout?tripId=${id}&seats=${seats}`);
    };

    if (isLoading) return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-slate-950">
            <div className="flex flex-col items-center gap-3">
                <div className="w-12 h-12 border-4 border-gray-200 dark:border-slate-800 border-t-brand-green rounded-full animate-spin" />
                <p className="text-gray-500 dark:text-slate-400 text-sm font-medium">Chargement du trajet...</p>
            </div>
        </div>
    );

    if (!trip) return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 dark:bg-slate-950 gap-4">
            <div className="w-20 h-20 rounded-2xl bg-gray-100 dark:bg-slate-800 flex items-center justify-center">
                <span className="material-symbols-outlined text-4xl text-gray-300 dark:text-slate-600">commute</span>
            </div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">Trajet introuvable</h1>
            <button onClick={() => navigate('/passenger/search')} className="text-brand-green hover:underline text-sm font-semibold">Retour à la recherche</button>
        </div>
    );

    const depTime = new Date(trip.departure?.time ? trip.departure.time : trip.departure_time);
    const totalPrice = (trip.pricing?.perSeat ? parseFloat(trip.pricing.perSeat) : trip.price_per_seat) * seats;
    const pricePerSeat = trip.pricing?.perSeat ? parseFloat(trip.pricing.perSeat) : trip.price_per_seat;
    const avgRating = trip.driver?.rating ? trip.driver.rating : (trip.driver_rating ? Number(trip.driver_rating).toFixed(1) : null);
    const estDuration = trip.distance?.durationMinutes || trip.est_duration || trip.duration || 150;
    const arrivalTime = new Date(depTime.getTime() + estDuration * 60000);
    const availableSeats = trip.seats?.available ?? trip.available_seats ?? 0;
    const maxSeats = trip.seats?.total ?? trip.max_passengers ?? 4;

    const fromWilaya = WILAYAS_STR.find(w => Number(w.code) === Number(trip.from?.wilayaId || trip.from_wilaya_id))?.name || trip.from?.city || trip.from_city;
    const toWilaya = WILAYAS_STR.find(w => Number(w.code) === Number(trip.to?.wilayaId || trip.to_wilaya_id))?.name || trip.to?.city || trip.to_city;
    const fromCity = trip.from?.city || trip.from_city;
    const toCity = trip.to?.city || trip.to_city;
    const driverName = trip.driver?.fullName || trip.driver_name;
    const driverAvatar = trip.driver?.avatarUrl || trip.driver_avatar;

    const isTripToday = depTime.toDateString() === new Date().toDateString();

    return (
        <div className="font-sans transition-colors duration-200 pb-20">
            {/* Back navigation */}
            <div className="max-w-6xl mx-auto px-4 py-3">
                <button onClick={() => navigate(-1)} className="flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400 hover:text-brand-green transition-colors font-medium group">
                    <span className="material-symbols-outlined text-lg group-hover:-translate-x-0.5 transition-transform">arrow_back</span>
                    Retour aux résultats
                </button>
            </div>

            {/* HERO SECTION — Date + Route Summary */}
            <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 dark:from-slate-900 dark:via-slate-950 dark:to-slate-900 text-white relative overflow-hidden mx-4 rounded-2xl lg:max-w-6xl lg:mx-auto">
                {/* Background decoration */}
                <div className="absolute inset-0 opacity-5">
                    <div className="absolute top-0 right-0 w-96 h-96 bg-brand-green rounded-full blur-[120px]" />
                    <div className="absolute bottom-0 left-0 w-72 h-72 bg-blue-500 rounded-full blur-[100px]" />
                </div>

                <div className="max-w-6xl mx-auto px-4 py-10 relative z-10">
                    {/* Date pill */}
                    <div className="flex items-center gap-3 mb-6">
                        <span className={cn(
                            "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider",
                            isTripToday
                                ? "bg-brand-green/20 text-brand-green border border-brand-green/30"
                                : "bg-white/10 text-white/80 border border-white/10"
                        )}>
                            <span className="material-symbols-outlined text-xs">calendar_month</span>
                            {format(depTime, 'EEEE d MMMM yyyy', { locale: fr })}
                        </span>
                        {isTripToday && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-brand-green text-white text-[10px] font-black">
                                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" /> AUJOURD'HUI
                            </span>
                        )}
                    </div>

                    {/* Route display */}
                    <div className="flex items-center gap-6 lg:gap-10">
                        {/* Departure */}
                        <div className="text-center lg:text-left">
                            <p className="text-4xl lg:text-5xl font-black tracking-tight">{format(depTime, 'HH:mm')}</p>
                            <p className="text-lg font-bold text-white/90 mt-1">{fromWilaya}</p>
                            {fromCity !== fromWilaya && <p className="text-sm text-white/50 font-medium">{fromCity}</p>}
                        </div>

                        {/* Timeline connector */}
                        <div className="flex-1 flex flex-col items-center gap-2 min-w-[100px]">
                            <div className="flex items-center w-full gap-1.5">
                                <div className="w-3 h-3 rounded-full border-2 border-brand-green bg-brand-green/30" />
                                <div className="flex-1 h-0.5 bg-gradient-to-r from-brand-green/60 via-white/20 to-white/30 relative rounded-full">
                                    <div className="absolute inset-0 flex items-center justify-center">
                                        <span className="bg-slate-800 dark:bg-slate-900 px-3 py-0.5 rounded-full text-[11px] font-black text-white/60 flex items-center gap-1 border border-white/10">
                                            <span className="material-symbols-outlined text-xs">directions_car</span>
                                            {Math.floor(estDuration / 60)}h{estDuration % 60 > 0 ? String(estDuration % 60).padStart(2, '0') : ''}
                                        </span>
                                    </div>
                                </div>
                                <div className="w-3 h-3 rounded-full bg-white/40" />
                            </div>
                        </div>

                        {/* Arrival */}
                        <div className="text-center lg:text-right">
                            <p className="text-4xl lg:text-5xl font-black tracking-tight text-white/60">{format(arrivalTime, 'HH:mm')}</p>
                            <p className="text-lg font-bold text-white/90 mt-1">{toWilaya}</p>
                            {toCity !== toWilaya && <p className="text-sm text-white/50 font-medium">{toCity}</p>}
                        </div>
                    </div>

                    {/* Quick stats */}
                    <div className="flex items-center gap-6 mt-6 flex-wrap">
                        <div className="flex items-center gap-2 text-white/50 text-sm font-medium">
                            <span className="material-symbols-outlined text-base">airline_seat_recline_extra</span>
                            <span className={cn(availableSeats <= 2 ? "text-amber-400" : "text-white/80")}>{availableSeats} place{availableSeats > 1 ? 's' : ''} disponible{availableSeats > 1 ? 's' : ''}</span>
                        </div>
                        <div className="w-px h-4 bg-white/20" />
                        <div className="flex items-center gap-2 text-white/50 text-sm font-medium">
                            <span className="material-symbols-outlined text-base">payments</span>
                            <span className="text-white font-black text-lg">{Number(pricePerSeat).toLocaleString()} DA</span>
                            <span>/place</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* MAIN CONTENT */}
            <div className="max-w-6xl mx-auto px-4 py-8">
                <div className="flex flex-col lg:flex-row gap-6">
                    {/* LEFT COLUMN */}
                    <div className="flex-1 min-w-0 space-y-5">

                        {/* Driver Card */}
                        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-800 overflow-hidden">
                            <div className="p-6">
                                <h3 className="text-xs font-black text-gray-400 dark:text-slate-500 uppercase tracking-widest mb-4">Conducteur</h3>
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-4">
                                        <div className="relative">
                                            <img src={driverAvatar || `https://ui-avatars.com/api/?name=${driverName}&background=22c55e&color=fff&size=80`}
                                                className="w-16 h-16 rounded-2xl object-cover border-2 border-gray-100 dark:border-slate-700" alt={driverName} />
                                            <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-brand-green rounded-lg border-2 border-white dark:border-slate-900 flex items-center justify-center">
                                                <span className="material-symbols-outlined text-white text-xs">check</span>
                                            </div>
                                        </div>
                                        <div>
                                            <h4 className="text-lg font-black text-gray-900 dark:text-white">{driverName}</h4>
                                            <div className="flex items-center gap-2 mt-1">
                                                {avgRating && (
                                                    <span className="inline-flex items-center gap-1 bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 px-2 py-0.5 rounded-lg text-xs font-bold border border-amber-100 dark:border-amber-800/30">
                                                        <span className="material-symbols-outlined text-xs fill-1">star</span>
                                                        {avgRating}
                                                    </span>
                                                )}
                                                <span className="text-xs text-gray-400 dark:text-slate-500 font-semibold">{trip.driver_trips_count || 0} trajets</span>
                                            </div>
                                            <div className="flex items-center gap-1 mt-1.5">
                                                <span className="material-symbols-outlined text-sm text-blue-500">verified_user</span>
                                                <span className="text-[11px] text-gray-500 dark:text-slate-400 font-bold">Profil Vérifié</span>
                                            </div>
                                        </div>
                                    </div>
                                    <button onClick={() => navigate(isAuthenticated ? `/passenger/messages` : '/login')}
                                        className="flex items-center gap-2 px-5 py-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-sm font-bold text-gray-700 dark:text-slate-300 hover:bg-brand-green/5 hover:border-brand-green/30 hover:text-brand-green transition-all">
                                        <span className="material-symbols-outlined text-lg">chat_bubble</span>
                                        <span className="hidden sm:inline">Contacter</span>
                                    </button>
                                </div>
                            </div>

                            {/* Preferences */}
                            <div className="px-6 pb-6 pt-0">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <div className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 dark:bg-slate-800/50">
                                        <span className="material-symbols-outlined text-lg text-gray-400 dark:text-slate-500">smoke_free</span>
                                        <span className="text-sm text-gray-600 dark:text-slate-400 font-medium">
                                            {trip.preferences?.includes('smoking') ? 'Fumeur autorisé' : 'Non-fumeur'}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 dark:bg-slate-800/50">
                                        <span className="material-symbols-outlined text-lg text-gray-400 dark:text-slate-500">airline_seat_recline_extra</span>
                                        <span className="text-sm text-gray-600 dark:text-slate-400 font-medium">Max. {maxSeats} passagers</span>
                                    </div>
                                    {trip.preferences?.includes('music') && (
                                        <div className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 dark:bg-slate-800/50">
                                            <span className="material-symbols-outlined text-lg text-gray-400 dark:text-slate-500">music_note</span>
                                            <span className="text-sm text-gray-600 dark:text-slate-400 font-medium">Musique autorisée</span>
                                        </div>
                                    )}
                                    {trip.preferences?.includes('pets') && (
                                        <div className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 dark:bg-slate-800/50">
                                            <span className="material-symbols-outlined text-lg text-gray-400 dark:text-slate-500">pets</span>
                                            <span className="text-sm text-gray-600 dark:text-slate-400 font-medium">Animaux autorisés</span>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Description */}
                            {trip.description && (
                                <div className="px-6 pb-6 pt-0">
                                    <div className="p-4 rounded-xl bg-blue-50/50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-800/30">
                                        <div className="flex items-start gap-2">
                                            <span className="material-symbols-outlined text-base text-blue-400 mt-0.5">format_quote</span>
                                            <p className="text-sm text-gray-600 dark:text-slate-400 italic leading-relaxed">{trip.description}</p>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Trip Route Details Card */}
                        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-800 p-6">
                            <h3 className="text-xs font-black text-gray-400 dark:text-slate-500 uppercase tracking-widest mb-5">Itinéraire détaillé</h3>
                            <div className="relative pl-8">
                                {/* Vertical line */}
                                <div className="absolute left-[11px] top-2 bottom-2 w-0.5 bg-gradient-to-b from-brand-green via-gray-200 dark:via-slate-700 to-gray-300 dark:to-slate-600 rounded-full" />

                                {/* Departure */}
                                <div className="relative mb-10">
                                    <div className="absolute -left-8 top-1 w-4 h-4 rounded-full bg-brand-green/20 border-2 border-brand-green flex items-center justify-center z-10">
                                        <div className="w-1.5 h-1.5 rounded-full bg-brand-green" />
                                    </div>
                                    <div>
                                        <p className="text-2xl font-black text-gray-900 dark:text-white">{format(depTime, 'HH:mm')}</p>
                                        <p className="text-base font-bold text-gray-700 dark:text-slate-300 mt-1">{fromWilaya}</p>
                                        {fromCity !== fromWilaya && <p className="text-sm text-gray-400 dark:text-slate-500 font-medium">{fromCity}</p>}
                                        {(trip.from?.address || trip.pickup_address) && (
                                            <div className="flex items-center gap-1.5 mt-2 text-xs text-gray-400 dark:text-slate-500 font-medium bg-gray-50 dark:bg-slate-800 px-3 py-1.5 rounded-lg w-fit">
                                                <span className="material-symbols-outlined text-xs">location_on</span>
                                                {trip.from?.address || trip.pickup_address}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Duration marker */}
                                <div className="relative mb-10 -mt-4">
                                    <div className="ml-0">
                                        <span className="inline-flex items-center gap-1.5 text-xs text-gray-400 dark:text-slate-500 font-bold bg-gray-50 dark:bg-slate-800 border border-gray-100 dark:border-slate-700 px-3 py-1.5 rounded-full">
                                            <span className="material-symbols-outlined text-xs">schedule</span>
                                            {Math.floor(estDuration / 60)}h{estDuration % 60 > 0 ? ` ${estDuration % 60}min` : ''}
                                        </span>
                                    </div>
                                </div>

                                {/* Arrival */}
                                <div className="relative">
                                    <div className="absolute -left-8 top-1 w-4 h-4 rounded-full bg-gray-200 dark:bg-slate-600 border-2 border-gray-300 dark:border-slate-500 flex items-center justify-center z-10">
                                        <div className="w-1.5 h-1.5 rounded-full bg-gray-400 dark:bg-slate-400" />
                                    </div>
                                    <div>
                                        <p className="text-2xl font-black text-gray-900 dark:text-white">
                                            {trip.estimatedArrival || trip.estimated_arrival
                                                ? format(new Date(trip.estimatedArrival || trip.estimated_arrival), 'HH:mm')
                                                : format(arrivalTime, 'HH:mm')}
                                        </p>
                                        <p className="text-base font-bold text-gray-700 dark:text-slate-300 mt-1">{toWilaya}</p>
                                        {toCity !== toWilaya && <p className="text-sm text-gray-400 dark:text-slate-500 font-medium">{toCity}</p>}
                                        {(trip.to?.address || trip.dropoff_address) && (
                                            <div className="flex items-center gap-1.5 mt-2 text-xs text-gray-400 dark:text-slate-500 font-medium bg-gray-50 dark:bg-slate-800 px-3 py-1.5 rounded-lg w-fit">
                                                <span className="material-symbols-outlined text-xs">flag</span>
                                                {trip.to?.address || trip.dropoff_address}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Reviews */}
                        {reviews && reviews.length > 0 && (
                            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-800 p-6">
                                <div className="flex items-center justify-between mb-5">
                                    <h3 className="text-xs font-black text-gray-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-2">
                                        <span className="material-symbols-outlined text-amber-400 text-base fill-1">star</span>
                                        Avis passagers
                                    </h3>
                                    <span className="text-xs font-bold text-gray-400 dark:text-slate-500">{reviews.length} avis</span>
                                </div>
                                <div className="space-y-4">
                                    {reviews.slice(0, 5).map((review: any, idx: number) => (
                                        <div key={idx} className="p-4 rounded-xl bg-gray-50 dark:bg-slate-800/50 border border-gray-100 dark:border-slate-800">
                                            <div className="flex items-center justify-between mb-2">
                                                <div className="flex items-center gap-3">
                                                    <img className="w-9 h-9 rounded-xl object-cover border border-gray-100 dark:border-slate-700"
                                                        src={review.reviewer_avatar || `https://ui-avatars.com/api/?name=${review.reviewer_name}&size=36&background=22c55e&color=fff`} alt={review.reviewer_name} />
                                                    <div>
                                                        <p className="text-sm font-bold text-gray-900 dark:text-white">{review.reviewer_name}</p>
                                                        <p className="text-[11px] text-gray-400 dark:text-slate-500 font-medium">{format(new Date(review.created_at), 'dd MMM yyyy', { locale: fr })}</p>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-0.5">
                                                    {[...Array(5)].map((_, i) => (
                                                        <span key={i} className={cn("material-symbols-outlined text-sm", i < review.rating ? 'text-amber-400 fill-1' : 'text-gray-200 dark:text-slate-700')}>star</span>
                                                    ))}
                                                </div>
                                            </div>
                                            {review.comment && <p className="text-sm text-gray-600 dark:text-slate-400 leading-relaxed mt-2">{review.comment}</p>}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* RIGHT COLUMN - Sticky Booking Widget */}
                    <div className="w-full lg:w-[360px] shrink-0">
                        <div className="sticky top-20">
                            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-xl shadow-gray-200/50 dark:shadow-none overflow-hidden">
                                {/* Price header */}
                                <div className="bg-gradient-to-r from-brand-green to-emerald-500 p-5 text-white">
                                    <p className="text-white/80 text-xs font-bold uppercase tracking-wider mb-1">Prix par place</p>
                                    <p className="text-3xl font-black">{Number(pricePerSeat).toLocaleString()} <span className="text-lg font-bold text-white/80">DA</span></p>
                                </div>

                                {/* Route mini summary */}
                                <div className="p-5 border-b border-gray-100 dark:border-slate-800">
                                    <p className="text-[10px] font-black text-gray-400 dark:text-slate-500 uppercase tracking-widest mb-3">
                                        {format(depTime, 'EEEE d MMMM', { locale: fr })}
                                    </p>
                                    <div className="relative pl-5">
                                        <div className="absolute left-[7px] top-2 bottom-2 w-0.5 bg-gray-200 dark:bg-slate-700 rounded-full" />
                                        <div className="relative mb-5">
                                            <div className="absolute -left-5 top-1.5 w-2.5 h-2.5 rounded-full border-2 border-brand-green bg-white dark:bg-slate-900" />
                                            <p className="text-sm font-black text-gray-900 dark:text-white">{format(depTime, 'HH:mm')}</p>
                                            <p className="text-xs font-bold text-gray-600 dark:text-slate-300">{fromWilaya}</p>
                                        </div>
                                        <div className="relative">
                                            <div className="absolute -left-5 top-1.5 w-2.5 h-2.5 rounded-full border-2 border-gray-300 dark:border-slate-500 bg-white dark:bg-slate-900" />
                                            <p className="text-sm font-black text-gray-900 dark:text-white">
                                                {trip.estimatedArrival || trip.estimated_arrival
                                                    ? format(new Date(trip.estimatedArrival || trip.estimated_arrival), 'HH:mm')
                                                    : format(arrivalTime, 'HH:mm')}
                                            </p>
                                            <p className="text-xs font-bold text-gray-600 dark:text-slate-300">{toWilaya}</p>
                                        </div>
                                    </div>
                                </div>

                                {/* Booking Controls */}
                                <div className="p-5">
                                    {existingBooking ? (
                                        <div className="text-center">
                                            <div className="w-16 h-16 rounded-2xl bg-brand-green/10 flex items-center justify-center mx-auto mb-3">
                                                <span className="material-symbols-outlined text-3xl text-brand-green">check_circle</span>
                                            </div>
                                            <p className="text-base font-black text-gray-900 dark:text-white mb-1">Déjà réservé !</p>
                                            <p className="text-sm text-gray-500 dark:text-slate-400 mb-4">
                                                {existingBooking.num_seats} siège{existingBooking.num_seats > 1 ? 's' : ''}
                                                {' · '}
                                                <span className={cn("font-bold",
                                                    existingBooking.status === 'confirmed' ? 'text-brand-green' :
                                                    existingBooking.status === 'pending' ? 'text-orange-500' : 'text-blue-500'
                                                )}>
                                                    {existingBooking.status === 'confirmed' ? 'Confirmée' :
                                                        existingBooking.status === 'pending' ? 'En attente' : 'Active'}
                                                </span>
                                            </p>
                                            <Link to="/passenger/bookings"
                                                className="w-full py-3 rounded-xl font-bold text-sm bg-brand-green text-white flex items-center justify-center gap-2 hover:bg-brand-dark transition-colors">
                                                <span className="material-symbols-outlined text-base">bookmark</span>
                                                Voir mes réservations
                                            </Link>
                                        </div>
                                    ) : (
                                        <>
                                            {/* Seats selector */}
                                            <div className="flex items-center justify-between mb-5 p-3 bg-gray-50 dark:bg-slate-800 rounded-xl">
                                                <div className="flex items-center gap-2">
                                                    <span className="material-symbols-outlined text-gray-400 dark:text-slate-500 text-lg">person</span>
                                                    <span className="text-sm font-bold text-gray-700 dark:text-slate-300">
                                                        {seats} passager{seats > 1 ? 's' : ''}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-1.5">
                                                    <button onClick={() => setSeats(Math.max(1, seats - 1))} disabled={seats <= 1}
                                                        className="w-8 h-8 rounded-lg border border-gray-200 dark:border-slate-700 flex items-center justify-center text-gray-500 dark:text-slate-400 hover:border-brand-green hover:text-brand-green disabled:opacity-30 transition-colors">
                                                        <span className="material-symbols-outlined text-sm">remove</span>
                                                    </button>
                                                    <span className="w-8 text-center text-sm font-black text-gray-900 dark:text-white">{seats}</span>
                                                    <button onClick={() => setSeats(Math.min(availableSeats, seats + 1))} disabled={seats >= availableSeats}
                                                        className="w-8 h-8 rounded-lg border border-gray-200 dark:border-slate-700 flex items-center justify-center text-gray-500 dark:text-slate-400 hover:border-brand-green hover:text-brand-green disabled:opacity-30 transition-colors">
                                                        <span className="material-symbols-outlined text-sm">add</span>
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Total price */}
                                            <div className="flex items-baseline justify-between mb-5">
                                                <span className="text-sm font-bold text-gray-500 dark:text-slate-400">Total</span>
                                                <div className="text-right">
                                                    <span className="text-3xl font-black text-gray-900 dark:text-white">{Number(totalPrice).toLocaleString()}</span>
                                                    <span className="text-sm font-bold text-gray-400 dark:text-slate-500 ml-1">DA</span>
                                                </div>
                                            </div>

                                            {/* Book Button */}
                                            <button onClick={handleBooking} disabled={availableSeats === 0}
                                                className={cn(
                                                    "w-full py-3.5 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2",
                                                    availableSeats === 0
                                                        ? 'bg-gray-100 dark:bg-slate-800 text-gray-400 dark:text-slate-500 cursor-not-allowed'
                                                        : 'bg-brand-green hover:bg-brand-dark text-white shadow-lg shadow-brand-green/25 hover:shadow-brand-green/40 hover:scale-[1.01]'
                                                )}>
                                                <span className="material-symbols-outlined text-lg">{availableSeats === 0 ? 'block' : 'bookmark_add'}</span>
                                                {availableSeats === 0 ? 'Complet' : 'Demande de réservation'}
                                            </button>

                                            {/* Availability */}
                                            {availableSeats > 0 && availableSeats <= 3 && (
                                                <p className="text-xs text-orange-500 dark:text-orange-400 font-bold text-center mt-3 flex items-center justify-center gap-1">
                                                    <span className="material-symbols-outlined text-xs">warning</span>
                                                    Plus que {availableSeats} place{availableSeats > 1 ? 's' : ''} disponible{availableSeats > 1 ? 's' : ''}
                                                </p>
                                            )}

                                            <p className="text-[11px] text-gray-400 dark:text-slate-500 text-center mt-4 leading-relaxed">
                                                Votre réservation sera confirmée lorsque le conducteur acceptera votre demande
                                            </p>
                                        </>
                                    )}
                                </div>
                            </div>

                            {/* Safety Trust badge */}
                            <div className="mt-4 p-4 rounded-xl bg-blue-50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-800/30">
                                <div className="flex items-center gap-3">
                                    <span className="material-symbols-outlined text-blue-500 text-xl">shield</span>
                                    <div>
                                        <p className="text-xs font-bold text-blue-800 dark:text-blue-300">Voyage sécurisé</p>
                                        <p className="text-[11px] text-blue-600/70 dark:text-blue-400/60 mt-0.5">Conducteur vérifié · Paiement sécurisé</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Mobile Bottom Bar */}
            <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-white dark:bg-slate-900 border-t border-gray-200 dark:border-slate-800 p-4 z-50 backdrop-blur-xl bg-white/95 dark:bg-slate-900/95">
                <div className="flex items-center justify-between gap-4 max-w-6xl mx-auto">
                    {existingBooking ? (
                        <>
                            <div>
                                <p className="text-sm font-bold text-brand-green flex items-center gap-1">
                                    <span className="material-symbols-outlined text-base">check_circle</span>
                                    Déjà réservé
                                </p>
                            </div>
                            <Link to="/passenger/bookings"
                                className="flex-1 py-3 rounded-xl font-bold text-sm bg-brand-green text-white text-center hover:bg-brand-dark transition-colors">
                                Mes réservations
                            </Link>
                        </>
                    ) : (
                        <>
                            <div>
                                <p className="text-2xl font-black text-gray-900 dark:text-white">{Number(totalPrice).toLocaleString()} <span className="text-sm font-bold text-gray-400 dark:text-slate-500">DA</span></p>
                                <p className="text-xs text-gray-500 dark:text-slate-400 font-medium">{seats} passager{seats > 1 ? 's' : ''}</p>
                            </div>
                            <button onClick={handleBooking} disabled={availableSeats === 0}
                                className={cn("flex-1 py-3 rounded-xl font-bold text-sm transition-colors",
                                    availableSeats === 0 ? 'bg-gray-100 dark:bg-slate-800 text-gray-400 dark:text-slate-500' : 'bg-brand-green hover:bg-brand-dark text-white')}>
                                {availableSeats === 0 ? 'Complet' : 'Réserver'}
                            </button>
                        </>
                    )}
                </div>
            </div>

        </div>
    );
};

export default TripDetails;

