import { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { tripsApi, reviewsApi, bookingsApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { WILAYAS_STR } from '../../constants/wilayas';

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

    // Check if user already has an active booking for this trip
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
        <div className="min-h-screen flex items-center justify-center bg-gray-50">
            <div className="flex flex-col items-center gap-3">
                <div className="w-10 h-10 border-4 border-gray-200 border-t-blue-500 rounded-full animate-spin" />
                <p className="text-gray-500 text-sm font-medium">Chargement du trajet...</p>
            </div>
        </div>
    );

    if (!trip) return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 gap-4">
            <span className="material-symbols-outlined text-6xl text-gray-300">commute</span>
            <h1 className="text-xl font-bold text-gray-900">Trajet introuvable</h1>
            <button onClick={() => navigate('/trips/search')} className="text-blue-600 hover:underline text-sm">Retour à la recherche</button>
        </div>
    );

    const depTime = new Date(trip.departure?.time ? trip.departure.time : trip.departure_time);
    const totalPrice = (trip.pricing?.perSeat ? parseFloat(trip.pricing.perSeat) : trip.price_per_seat) * seats;
    const avgRating = trip.driver?.rating ? trip.driver.rating : (trip.driver_rating ? Number(trip.driver_rating).toFixed(1) : null);

    return (
        <div className="min-h-screen bg-gray-50 font-sans">
            {/* HEADER */}
            <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
                <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
                    <Link to="/" className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-brand-green flex items-center justify-center text-white">
                            <span className="material-symbols-outlined text-lg">commute</span>
                        </div>
                        <span className="font-extrabold text-gray-900 text-lg hidden sm:block">Roh<span className="text-brand-green">Win</span>Bghit</span>
                    </Link>
                    <div className="flex items-center gap-3">
                        {isAuthenticated && user ? (
                            <div className="flex items-center gap-2">
                                <img alt="User" className="w-8 h-8 rounded-full object-cover border border-gray-200"
                                    src={user.avatarUrl || `https://ui-avatars.com/api/?name=${user.fullName}&background=random`} />
                                <span className="text-sm font-medium text-gray-700 hidden sm:block">{user.fullName}</span>
                            </div>
                        ) : (
                            <div className="flex items-center gap-2">
                                <Link to="/login" className="text-sm font-medium text-gray-600 hover:text-gray-900">Connexion</Link>
                                <Link to="/register" className="bg-brand-green text-white text-sm font-bold px-4 py-1.5 rounded-full hover:bg-brand-dark transition-colors">Inscription</Link>
                            </div>
                        )}
                    </div>
                </div>
            </header>

            {/* BREADCRUMB */}
            <div className="bg-white border-b border-gray-100">
                <div className="max-w-6xl mx-auto px-4 py-3">
                    <div className="flex items-center gap-2 text-sm text-gray-500">
                        <button onClick={() => navigate(-1)} className="flex items-center gap-1 hover:text-gray-700 transition-colors">
                            <span className="material-symbols-outlined text-base">arrow_back</span>
                            Retour aux résultats
                        </button>
                        <span>›</span>
                        <span className="text-gray-900 font-medium">{WILAYAS_STR.find(w => Number(w.code) === Number(trip.from_wilaya_id))?.name || trip.from_city} → {WILAYAS_STR.find(w => Number(w.code) === Number(trip.to_wilaya_id))?.name || trip.to_city}</span>
                    </div>
                </div>
            </div>

            <div className="max-w-6xl mx-auto px-4 py-8">
                <h1 className="text-2xl font-bold text-gray-900 mb-6">Détails du trajet</h1>

                <div className="flex flex-col lg:flex-row gap-6">
                    {/* LEFT COLUMN */}
                    <div className="flex-1 min-w-0 space-y-4">

                        {/* Trip Timeline Card */}
                        <div className="bg-white rounded-xl border border-gray-200 p-6">
                            {/* Route Timeline */}
                            <div className="relative pl-6">
                                {/* Vertical line */}
                                <div className="absolute left-[9px] top-3 bottom-3 w-0.5 bg-gray-200" />

                                {/* Departure */}
                                <div className="relative flex gap-4 mb-8">
                                    <div className="absolute -left-6 top-1 w-3 h-3 rounded-full border-2 border-blue-500 bg-white z-10" />
                                    <div>
                                        <p className="text-xl font-bold text-gray-900">{format(depTime, 'HH:mm')}</p>
                                        <p className="text-base font-semibold text-gray-700 mt-0.5">{WILAYAS_STR.find(w => Number(w.code) === Number(trip.from?.wilayaId || trip.from_wilaya_id))?.name || trip.from?.city || trip.from_city}</p>
                                        <p className="text-sm text-gray-500 mt-0.5">{trip.from?.city || trip.from_city}</p>
                                        {(trip.from?.address || trip.pickup_address) && (
                                            <p className="text-sm text-gray-500 mt-1 flex items-center gap-1">
                                                <span className="material-symbols-outlined text-sm text-gray-400">location_on</span>
                                                {trip.from?.address || trip.pickup_address}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                {/* Duration */}
                                <div className="relative flex gap-4 mb-8 -mt-4">
                                    <div className="absolute -left-[18px] top-0 w-px h-full bg-transparent" />
                                    <div className="ml-0">
                                        <span className="inline-flex items-center gap-1 text-xs text-gray-400 font-medium bg-gray-50 border border-gray-100 px-2 py-1 rounded-full">
                                            <span className="material-symbols-outlined text-xs">schedule</span>
                                            {trip.distance?.durationMinutes || trip.est_duration || trip.duration ? `${Math.floor((trip.distance?.durationMinutes || trip.est_duration || trip.duration) / 60)}h ${(trip.distance?.durationMinutes || trip.est_duration || trip.duration) % 60 > 0 ? (trip.distance?.durationMinutes || trip.est_duration || trip.duration) % 60 + 'min' : ''}` : 'Durée estimée'}
                                        </span>
                                    </div>
                                </div>

                                {/* Arrival */}
                                <div className="relative flex gap-4">
                                    <div className="absolute -left-6 top-1 w-3 h-3 rounded-full border-2 border-gray-400 bg-white z-10" />
                                    <div>
                                        <p className="text-xl font-bold text-gray-900">
                                            {trip.estimatedArrival || trip.estimated_arrival 
                                              ? format(new Date(trip.estimatedArrival || trip.estimated_arrival), 'HH:mm') 
                                              : format(new Date(depTime.getTime() + ((trip.distance?.durationMinutes || trip.duration || trip.est_duration || 150) * 60000)), 'HH:mm')}
                                        </p>
                                        <p className="text-base font-semibold text-gray-700 mt-0.5">{WILAYAS_STR.find(w => Number(w.code) === Number(trip.to?.wilayaId || trip.to_wilaya_id))?.name || trip.to?.city || trip.to_city}</p>
                                        <p className="text-sm text-gray-500 mt-0.5">{trip.to?.city || trip.to_city}</p>
                                        {(trip.to?.address || trip.dropoff_address) && (
                                            <p className="text-sm text-gray-500 mt-1 flex items-center gap-1">
                                                <span className="material-symbols-outlined text-sm text-gray-400">flag</span>
                                                {trip.to?.address || trip.dropoff_address}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Driver Card */}
                        <div className="bg-white rounded-xl border border-gray-200 p-6">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-4">
                                    <div className="relative">
                                        <img src={trip.driver_avatar || `https://ui-avatars.com/api/?name=${trip.driver_name}&background=random&size=80`}
                                            className="w-16 h-16 rounded-full object-cover border-2 border-gray-100" alt={trip.driver_name} />
                                        <div className="absolute -bottom-0.5 -right-0.5 w-5 h-5 bg-brand-green rounded-full border-2 border-white flex items-center justify-center">
                                            <span className="material-symbols-outlined text-white text-[10px]">check</span>
                                        </div>
                                    </div>
                                    <div>
                                        <h3 className="text-lg font-bold text-gray-900">{trip.driver_name}</h3>
                                        <div className="flex items-center gap-1.5 mt-0.5">
                                            {avgRating && (
                                                <>
                                                    <span className="material-symbols-outlined text-yellow-400 text-base fill-1">star</span>
                                                    <span className="text-sm font-bold text-gray-800">{avgRating}</span>
                                                    <span className="text-sm text-gray-400">·</span>
                                                </>
                                            )}
                                            <span className="text-sm text-gray-500">{trip.driver_trips_count || 0} trajets</span>
                                        </div>
                                        <div className="flex items-center gap-1 mt-1">
                                            <span className="material-symbols-outlined text-sm text-blue-500">verified_user</span>
                                            <span className="text-xs text-gray-500 font-medium">Profil Vérifié</span>
                                        </div>
                                    </div>
                                </div>
                                <button onClick={() => navigate(isAuthenticated ? `/driver/messages/${trip.driver_id}` : '/login')}
                                    className="flex items-center gap-2 px-4 py-2 border border-gray-200 rounded-full text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors">
                                    <span className="material-symbols-outlined text-base text-brand-green">chat_bubble</span>
                                    Contacter {trip.driver_name?.split(' ')[0]}
                                </button>
                            </div>

                            {/* Driver preferences */}
                            <div className="mt-4 pt-4 border-t border-gray-100 space-y-2">
                                <div className="flex items-center gap-2 text-sm text-gray-600">
                                    <span className="material-symbols-outlined text-base text-gray-400">smoke_free</span>
                                    {trip.preferences?.includes('smoking') ? 'Fumeur autorisé' : 'Pas de cigarette, svp'}
                                </div>
                                <div className="flex items-center gap-2 text-sm text-gray-600">
                                    <span className="material-symbols-outlined text-base text-gray-400">airline_seat_recline_extra</span>
                                    Max. {trip.max_passengers || 3} à l'arrière
                                </div>
                                {trip.description && (
                                    <div className="flex items-start gap-2 text-sm text-gray-600 mt-2 pt-2 border-t border-gray-50">
                                        <span className="material-symbols-outlined text-base text-gray-400 mt-0.5">info</span>
                                        <p className="italic text-gray-500">{trip.description}</p>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Reviews */}
                        {reviews && reviews.length > 0 && (
                            <div className="bg-white rounded-xl border border-gray-200 p-6">
                                <h3 className="text-base font-bold text-gray-900 mb-4 flex items-center gap-2">
                                    <span className="material-symbols-outlined text-yellow-400 text-lg fill-1">star</span>
                                    Avis passagers
                                </h3>
                                <div className="space-y-4">
                                    {reviews.map((review: any, idx: number) => (
                                        <div key={idx} className="pb-4 border-b border-gray-50 last:border-0 last:pb-0">
                                            <div className="flex items-center justify-between mb-2">
                                                <div className="flex items-center gap-2">
                                                    <img className="w-8 h-8 rounded-full object-cover"
                                                        src={review.reviewer_avatar || `https://ui-avatars.com/api/?name=${review.reviewer_name}&size=32`} alt={review.reviewer_name} />
                                                    <div>
                                                        <p className="text-sm font-semibold text-gray-900">{review.reviewer_name}</p>
                                                        <p className="text-xs text-gray-400">{format(new Date(review.created_at), 'MMM yyyy')}</p>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-0.5">
                                                    {[...Array(5)].map((_, i) => (
                                                        <span key={i} className={`material-symbols-outlined text-sm ${i < review.rating ? 'text-yellow-400 fill-1' : 'text-gray-200'}`}>star</span>
                                                    ))}
                                                </div>
                                            </div>
                                            <p className="text-sm text-gray-600 leading-relaxed">{review.comment}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* RIGHT COLUMN - Sticky Booking Widget */}
                    <div className="w-full lg:w-80 shrink-0">
                        <div className="sticky top-20">
                            <div className="bg-white rounded-xl border border-gray-200 shadow-lg overflow-hidden">
                                {/* Trip Summary in Widget */}
                                <div className="p-5 border-b border-gray-100">
                                    <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-3">
                                        {format(depTime, 'EEEE d MMMM', { locale: fr })}
                                    </p>
                                    {/* Mini Timeline */}
                                    <div className="relative pl-5">
                                        <div className="absolute left-[7px] top-2 bottom-2 w-0.5 bg-gray-200" />
                                        <div className="relative mb-4">
                                            <div className="absolute -left-5 top-1.5 w-2.5 h-2.5 rounded-full border-2 border-blue-500 bg-white" />
                                            <p className="text-sm font-bold text-gray-900">{format(depTime, 'HH:mm')}</p>
                                            <p className="text-xs font-semibold text-gray-700">{WILAYAS_STR.find(w => Number(w.code) === Number(trip.from?.wilayaId || trip.from_wilaya_id))?.name || trip.from?.city || trip.from_city}</p>
                                            <p className="text-xs text-gray-500">{trip.from?.city || trip.from_city}</p>
                                            {(trip.from?.address || trip.pickup_address) && <p className="text-xs text-gray-400 mt-0.5">{trip.from?.address || trip.pickup_address}</p>}
                                        </div>
                                        <div className="relative">
                                            <div className="absolute -left-5 top-1.5 w-2.5 h-2.5 rounded-full border-2 border-gray-400 bg-white" />
                                            <p className="text-sm font-bold text-gray-900">
                                                {trip.estimatedArrival || trip.estimated_arrival 
                                                  ? format(new Date(trip.estimatedArrival || trip.estimated_arrival), 'HH:mm') 
                                                  : format(new Date(depTime.getTime() + ((trip.distance?.durationMinutes || trip.duration || trip.est_duration || 150) * 60000)), 'HH:mm')}
                                            </p>
                                            <p className="text-xs font-semibold text-gray-700">{WILAYAS_STR.find(w => Number(w.code) === Number(trip.to?.wilayaId || trip.to_wilaya_id))?.name || trip.to?.city || trip.to_city}</p>
                                            <p className="text-xs text-gray-500">{trip.to?.city || trip.to_city}</p>
                                            {(trip.to?.address || trip.dropoff_address) && <p className="text-xs text-gray-400 mt-0.5">{trip.to?.address || trip.dropoff_address}</p>}
                                        </div>
                                    </div>

                                    {/* Driver mini */}
                                    <div className="flex items-center gap-2 mt-4 pt-4 border-t border-gray-50">
                                        <img src={trip.driver?.avatarUrl || trip.driver_avatar || `https://ui-avatars.com/api/?name=${trip.driver?.fullName || trip.driver_name}&background=random&size=32`}
                                            className="w-8 h-8 rounded-full object-cover" alt={trip.driver?.fullName || trip.driver_name} />
                                        <div className="flex-1 min-w-0">
                                            <p className="text-xs font-semibold text-gray-800 truncate">{trip.driver?.firstName || trip.driver_name?.split(' ')[0]}</p>
                                            {avgRating && (
                                                <div className="flex items-center gap-0.5">
                                                    <span className="material-symbols-outlined text-yellow-400 text-xs fill-1">star</span>
                                                    <span className="text-xs text-gray-500">{avgRating}</span>
                                                    {(trip.driver?.rating || trip.driver_rating) && Number(trip.driver?.rating || trip.driver_rating) >= 4.5 && (
                                                        <span className="ml-1 text-[10px] font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded-full">Super Driver</span>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Booking Controls */}
                                <div className="p-5">
                                    {existingBooking ? (
                                        /* ── Already booked state ── */
                                        <div className="text-center">
                                            <div className="w-14 h-14 rounded-full bg-green-50 flex items-center justify-center mx-auto mb-3">
                                                <span className="material-symbols-outlined text-3xl text-brand-green">check_circle</span>
                                            </div>
                                            <p className="text-base font-bold text-gray-900 mb-1">Vous avez déjà réservé</p>
                                            <p className="text-sm text-gray-500 mb-4">
                                                {existingBooking.num_seats} siège{existingBooking.num_seats > 1 ? 's' : ''} réservé{existingBooking.num_seats > 1 ? 's' : ''}
                                                {' · '}
                                                <span className={`font-semibold ${existingBooking.status === 'confirmed' ? 'text-brand-green' :
                                                        existingBooking.status === 'pending' ? 'text-orange-500' : 'text-blue-600'
                                                    }`}>
                                                    {existingBooking.status === 'confirmed' ? 'Confirmée' :
                                                        existingBooking.status === 'pending' ? 'En attente' : 'Active'}
                                                </span>
                                            </p>
                                            <Link to="/passenger/bookings"
                                                className="w-full py-3 rounded-xl font-bold text-sm bg-brand-green text-white flex items-center justify-center gap-2 hover:bg-brand-dark transition-colors">
                                                <span className="material-symbols-outlined text-base">bookmark</span>
                                                Voir mes réservations
                                            </Link>
                                            <p className="text-xs text-gray-400 mt-3">Vous ne pouvez pas réserver ce trajet deux fois.</p>
                                        </div>
                                    ) : (
                                        /* ── Normal booking state ── */
                                        <>
                                            {/* Seats selector */}
                                            <div className="flex items-center justify-between mb-4">
                                                <span className="text-sm font-medium text-gray-700">
                                                    {seats} passager{seats > 1 ? 's' : ''}
                                                </span>
                                                <div className="flex items-center gap-2">
                                                    <button onClick={() => setSeats(Math.max(1, seats - 1))} disabled={seats <= 1}
                                                        className="w-7 h-7 rounded-full border border-gray-200 flex items-center justify-center text-gray-500 hover:border-gray-400 disabled:opacity-30 transition-colors">
                                                        <span className="material-symbols-outlined text-sm">remove</span>
                                                    </button>
                                                    <span className="w-6 text-center text-sm font-bold text-gray-900">{seats}</span>
                                                    <button onClick={() => setSeats(Math.min(trip.seats?.available || trip.available_seats, seats + 1))} disabled={seats >= (trip.seats?.available || trip.available_seats)}
                                                        className="w-7 h-7 rounded-full border border-gray-200 flex items-center justify-center text-gray-500 hover:border-gray-400 disabled:opacity-30 transition-colors">
                                                        <span className="material-symbols-outlined text-sm">add</span>
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Price */}
                                            <div className="flex items-baseline justify-between mb-4">
                                                <span className="text-sm text-gray-500">Total</span>
                                                <div className="text-right">
                                                    <span className="text-2xl font-black text-gray-900">{totalPrice}</span>
                                                    <span className="text-sm font-bold text-gray-500 ml-1">DA</span>
                                                </div>
                                            </div>

                                {/* Book Button */}
                                            <button onClick={handleBooking} disabled={trip.seats?.available === 0 || trip.available_seats === 0}
                                                className={`w-full py-3 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 ${(trip.seats?.available === 0 || trip.available_seats === 0)
                                                    ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                                    : 'bg-brand-green hover:bg-brand-dark text-white shadow-md shadow-brand-green/20'
                                                    }`}>
                                                <span className="material-symbols-outlined text-base">bookmark</span>
                                                {(trip.seats?.available === 0 || trip.available_seats === 0) ? 'Complet' : 'Demande de réservation'}
                                            </button>

                                            {/* Availability */}
                                            {(trip.seats?.available || trip.available_seats) > 0 && (trip.seats?.available || trip.available_seats) <= 3 && (
                                                <p className="text-xs text-orange-500 font-medium text-center mt-2">
                                                    Plus que {trip.seats?.available || trip.available_seats} place{(trip.seats?.available || trip.available_seats) > 1 ? 's' : ''} disponible{(trip.seats?.available || trip.available_seats) > 1 ? 's' : ''}
                                                </p>
                                            )}

                                            {/* Trust note */}
                                            <p className="text-xs text-gray-400 text-center mt-3 leading-relaxed">
                                                Votre réservation sera confirmée lorsque le conducteur acceptera votre demande
                                            </p>
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Mobile Bottom Bar */}
            <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-4 z-50">
                <div className="flex items-center justify-between gap-4 max-w-6xl mx-auto">
                    {existingBooking ? (
                        <>
                            <div>
                                <p className="text-sm font-bold text-brand-green flex items-center gap-1">
                                    <span className="material-symbols-outlined text-base">check_circle</span>
                                    Déjà réservé
                                </p>
                                <p className="text-xs text-gray-500">{existingBooking.num_seats} siège{existingBooking.num_seats > 1 ? 's' : ''}</p>
                            </div>
                            <Link to="/passenger/bookings"
                                className="flex-1 py-3 rounded-xl font-bold text-sm bg-brand-green text-white text-center">
                                Mes réservations
                            </Link>
                        </>
                    ) : (
                        <>
                            <div>
                                <p className="text-xl font-black text-gray-900">{totalPrice} <span className="text-sm font-bold text-gray-400">DA</span></p>
                                <p className="text-xs text-gray-500">{seats} passager{seats > 1 ? 's' : ''}</p>
                            </div>
                            <button onClick={handleBooking} disabled={trip.seats?.available === 0 || trip.available_seats === 0}
                                className={`flex-1 py-3 rounded-xl font-bold text-sm ${(trip.seats?.available === 0 || trip.available_seats === 0) ? 'bg-gray-100 text-gray-400' : 'bg-brand-green text-white'}`}>
                                {(trip.seats?.available === 0 || trip.available_seats === 0) ? 'Complet' : 'Réserver'}
                            </button>
                        </>
                    )}
                </div>
            </div>
            
            {/* FOOTER */}
            <footer className="bg-white border-t border-gray-100 mt-8 pb-20 lg:pb-0">
              <div className="max-w-6xl mx-auto px-4 py-8">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8 pb-8 border-b border-gray-100">
                  <div className="space-y-4 md:col-span-1">
                    <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-brand-green flex items-center justify-center text-white">
                            <span className="material-symbols-outlined text-lg">commute</span>
                        </div>
                        <span className="font-extrabold text-gray-900 text-lg">Roh<span className="text-brand-green">Win</span>Bghit</span>
                    </div>
                    <p className="text-xs text-gray-400 leading-relaxed">Covoiturage inter-wilayas en Algérie. Sûr, simple et économique.</p>
                  </div>
                  <div>
                    <h4 className="font-bold text-gray-900 text-sm mb-3">Trajets populaires</h4>
                    <ul className="space-y-2">
                      {[{ from: 'Alger', to: 'Oran' }, { from: 'Alger', to: 'Constantine' }, { from: 'Oran', to: 'Alger' }, { from: 'Sétif', to: 'Alger' }].map(r => (
                        <li key={`${r.from}-${r.to}`}><Link to={`/trips/search?from=${r.from}&to=${r.to}`} className="text-xs text-gray-500 hover:text-brand-green transition-colors">Covoiturage {r.from} → {r.to}</Link></li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-bold text-gray-900 text-sm mb-3">Entreprise</h4>
                    <ul className="space-y-2">
                      {['À propos', 'Comment ça marche', 'Transparence'].map(l => (
                        <li key={l}><a href="#" className="text-xs text-gray-500 hover:text-brand-green transition-colors">{l}</a></li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-bold text-gray-900 text-sm mb-3">Support</h4>
                    <ul className="space-y-2">
                      {["Centre d'aide", 'Informations légales', 'Paramètres des cookies'].map(l => (
                        <li key={l}><a href="#" className="text-xs text-gray-500 hover:text-brand-green transition-colors">{l}</a></li>
                      ))}
                    </ul>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                  <p className="text-xs text-gray-400">© RohWinBghit, 2026</p>
                  <div className="flex items-center gap-4">
                    {['facebook', 'twitter', 'instagram'].map(s => (
                      <a key={s} href="#" className="text-gray-400 hover:text-gray-600 transition-colors">
                        <span className="material-symbols-outlined text-lg">{s === 'twitter' ? 'close' : s === 'facebook' ? 'group' : 'photo_camera'}</span>
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            </footer>
        </div>
    );
};

export default TripDetails;
