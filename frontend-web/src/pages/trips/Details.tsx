import { useState } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { tripsApi, reviewsApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

const TripDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const { isAuthenticated, user } = useAuthStore();
    const [seats, setSeats] = useState(1);

    const { data: trip, isLoading } = useQuery({
        queryKey: ['trip-details', id],
        queryFn: async () => {
            const response = await tripsApi.getById(id as string);
            return response.data.data;
        }
    });

    const { data: reviews } = useQuery({
        queryKey: ['reviews', trip?.driver_id],
        enabled: !!trip?.driver_id,
        queryFn: async () => {
            const response = await reviewsApi.getByUser(trip.driver_id);
            return response.data.data;
        }
    });

    const handleBooking = () => {
        if (!isAuthenticated) {
            navigate('/login', { state: { from: `/trips/${id}` } });
            return;
        }
        navigate(`/passenger/booking/checkout?tripId=${id}&seats=${seats}`);
    };

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <div className="flex flex-col items-center">
                    <div className="w-12 h-12 border-4 border-brand-green/30 border-t-brand-green rounded-full animate-spin mb-4"></div>
                    <p className="text-slate-500 font-medium">Chargement du trajet...</p>
                </div>
            </div>
        );
    }

    if (!trip) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 gap-4">
                <span className="material-symbols-outlined text-6xl text-slate-300">trip_origin</span>
                <h1 className="text-2xl font-bold text-slate-900">Trajet introuvable</h1>
                <button onClick={() => navigate('/trips/search')} className="text-brand-green hover:underline">
                    Retour à la recherche
                </button>
            </div>
        );
    }

    return (
        <div className="mapcn-bg min-h-screen flex flex-col relative pb-20">
            <div className="mapcn-pattern"></div>

            {/* HEADER */}
            <header className="bg-white/95 backdrop-blur-md sticky top-0 z-50 border-b border-brand-green/10">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex justify-between items-center h-20">
                        <Link to="/" className="flex items-center gap-3 cursor-pointer group">
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-brand-green to-brand-dark flex items-center justify-center text-white shadow-soft transform rotate-3 group-hover:rotate-6 transition-transform">
                                <span className="material-symbols-outlined text-2xl">commute</span>
                            </div>
                            <span className="text-2xl font-extrabold text-slate-900 tracking-tight">Roh<span className="text-brand-green">Win</span>Bghit</span>
                        </Link>
                        <nav className="hidden md:flex items-center gap-10">
                            <Link to="/trips/search" className="flex items-center gap-2 text-slate-600 hover:text-brand-green transition-colors font-bold text-sm tracking-wide">
                                <span className="material-symbols-outlined text-xl">search</span>
                                Rechercher
                            </Link>
                            <Link to="/driver/publish" className="flex items-center gap-2 text-slate-600 hover:text-brand-green transition-colors font-bold text-sm tracking-wide">
                                <span className="material-symbols-outlined text-xl">add_circle</span>
                                Publier un trajet
                            </Link>
                        </nav>
                        <div className="hidden md:flex items-center gap-4">
                            {isAuthenticated && user ? (
                                <div className="flex items-center gap-2 bg-slate-50 pl-2 pr-4 py-1.5 rounded-full border border-slate-200">
                                    <img alt="Current User" className="w-8 h-8 rounded-full border border-white shadow-sm object-cover" src={user.avatarUrl || "https://ui-avatars.com/api/?name=" + user.fullName} />
                                    <span className="font-bold text-slate-700 text-sm">{user.fullName}</span>
                                </div>
                            ) : (
                                <div className="flex items-center gap-3">
                                    <Link to="/login" className="px-5 py-2.5 text-sm font-bold text-slate-700 hover:text-brand-green transition-colors">Connexion</Link>
                                    <Link to="/register" className="bg-slate-900 text-white px-6 py-2.5 rounded-full font-bold text-sm hover:bg-slate-800 transition-all shadow-lg shadow-slate-900/20">
                                        Inscription
                                    </Link>
                                </div>
                            )}
                        </div>
                        <div className="md:hidden flex items-center">
                            <button className="text-slate-600 hover:text-brand-green p-2 rounded-full hover:bg-slate-50 transition-colors">
                                <span className="material-symbols-outlined text-2xl">menu</span>
                            </button>
                        </div>
                    </div>
                </div>
            </header>

            <main className="flex-grow w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 relative z-10">
                <div className="flex flex-col lg:flex-row gap-8 relative">

                    {/* LEFT COLUMN */}
                    <div className="w-full lg:w-[65%] flex flex-col gap-6 order-2 lg:order-1">

                        {/* Driver Info Card */}
                        <div className="bg-white rounded-3xl p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                            <div className="flex items-center gap-4">
                                <div className="relative">
                                    <img alt="Driver" className="w-20 h-20 rounded-full object-cover border-4 border-white shadow-md"
                                        src={trip.driver_avatar || `https://ui-avatars.com/api/?name=${trip.driver_name}`} />
                                    <div className="absolute -bottom-1 -right-1 bg-brand-green text-white rounded-full p-[3px] border-2 border-white shadow-sm">
                                        <span className="material-symbols-outlined text-[10px] font-bold block">check</span>
                                    </div>
                                </div>
                                <div>
                                    <h3 className="text-xl font-bold text-slate-900">{trip.driver_name}</h3>
                                    <div className="flex items-center gap-1 mt-1">
                                        <span className="material-symbols-outlined text-yellow-400 text-lg fill-1">star</span>
                                        <span className="font-bold text-slate-800">{trip.driver_rating ? Number(trip.driver_rating).toFixed(1) : 'New'}</span>
                                        <span className="text-slate-400 text-sm font-medium">({trip.driver_trips_count || 0} trajets)</span>
                                    </div>
                                    <div className="flex items-center gap-1 mt-1 text-xs font-bold text-slate-500 bg-slate-50 px-2 py-0.5 rounded-full w-fit">
                                        <span className="material-symbols-outlined text-sm text-brand-green">verified_user</span> Identité vérifiée
                                    </div>
                                </div>
                            </div>
                            <div className="flex flex-col items-end gap-3 w-full md:w-auto">
                                <div className="flex items-center gap-2 flex-wrap justify-end">
                                    {/* Dynamic Preferences */}
                                    {trip.preferences && trip.preferences.includes('music') && (
                                        <span className="px-3 py-1.5 rounded-full bg-indigo-50 text-indigo-600 border border-indigo-100 text-xs font-bold uppercase tracking-wide flex items-center">
                                            <span className="material-symbols-outlined text-sm mr-1">music_note</span> Musique
                                        </span>
                                    )}
                                    {trip.preferences && trip.preferences.includes('smoking') ? (
                                        <span className="px-3 py-1.5 rounded-full bg-orange-50 text-orange-600 border border-orange-100 text-xs font-bold uppercase tracking-wide flex items-center">
                                            <span className="material-symbols-outlined text-sm mr-1">smoking_rooms</span> Fumeur
                                        </span>
                                    ) : (
                                        <span className="px-3 py-1.5 rounded-full bg-green-50 text-green-600 border border-green-100 text-xs font-bold uppercase tracking-wide flex items-center">
                                            <span className="material-symbols-outlined text-sm mr-1">smoke_free</span> Non Fumeur
                                        </span>
                                    )}
                                    {trip.preferences && trip.preferences.includes('pets') ? (
                                        <span className="px-3 py-1.5 rounded-full bg-amber-50 text-amber-600 border border-amber-100 text-xs font-bold uppercase tracking-wide flex items-center">
                                            <span className="material-symbols-outlined text-sm mr-1">pets</span> Animaux OK
                                        </span>
                                    ) : (
                                        <span className="px-3 py-1.5 rounded-full bg-slate-50 text-slate-500 border border-slate-100 text-xs font-bold uppercase tracking-wide flex items-center">
                                            <span className="material-symbols-outlined text-sm mr-1">block</span> Pas d'animaux
                                        </span>
                                    )}
                                </div>
                                <button
                                    onClick={() => navigate(isAuthenticated ? `/driver/messages/${trip.driver_id}` : '/login')}
                                    className="px-5 py-2.5 rounded-full bg-white border border-slate-200 text-slate-700 font-bold text-sm hover:bg-slate-50 hover:border-slate-300 transition-all shadow-sm flex items-center gap-2"
                                >
                                    <span className="material-symbols-outlined text-lg text-brand-green">chat_bubble</span> Contacter
                                </button>
                            </div>
                        </div>

                        {/* Trip Details Card */}
                        <div className="bg-white rounded-3xl p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100">
                            <h3 className="text-xl font-bold text-slate-900 mb-8 flex items-center gap-2">
                                <span className="w-8 h-8 rounded-full bg-brand-light text-brand-green flex items-center justify-center">
                                    <span className="material-symbols-outlined text-lg">info</span>
                                </span>
                                Détails du voyage
                            </h3>
                            <div className="grid md:grid-cols-2 gap-8">
                                <div className="space-y-6">
                                    <div className="flex items-start gap-4 p-4 rounded-2xl bg-slate-50/50 border border-slate-100">
                                        <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-slate-400 shadow-sm shrink-0">
                                            <span className="material-symbols-outlined text-xl">directions_car</span>
                                        </div>
                                        <div>
                                            <p className="font-bold text-slate-900">{trip.car_brand} {trip.car_model || 'Véhicule'}</p>
                                            <p className="text-xs font-bold text-slate-500 mt-0.5">{trip.car_color ? `${trip.car_color} • ` : ''} {trip.car_year || ''}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-4 p-4 rounded-2xl bg-slate-50/50 border border-slate-100">
                                        <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-slate-400 shadow-sm shrink-0">
                                            <span className="material-symbols-outlined text-xl">airline_seat_recline_extra</span>
                                        </div>
                                        <div>
                                            <p className="font-bold text-slate-900">Max. {trip.max_passengers || 3} à l'arrière</p>
                                            <p className="text-xs font-bold text-slate-500 mt-0.5">Confort garanti</p>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-4 p-4 rounded-2xl bg-slate-50/50 border border-slate-100">
                                        <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-slate-400 shadow-sm shrink-0">
                                            <span className="material-symbols-outlined text-xl">luggage</span>
                                        </div>
                                        <div>
                                            <p className="font-bold text-slate-900">Bagages {trip.luggage_size || 'Moyen'}</p>
                                            <p className="text-xs font-bold text-slate-500 mt-0.5">Valise standard acceptée</p>
                                        </div>
                                    </div>
                                </div>

                                <div className="bg-brand-light/30 rounded-3xl p-6 relative overflow-hidden">
                                    <div className="absolute top-0 right-0 p-4 opacity-10">
                                        <span className="material-symbols-outlined text-8xl text-brand-green">format_quote</span>
                                    </div>
                                    <div className="flex gap-2 text-brand-green mb-3">
                                        <span className="material-symbols-outlined text-xl">format_quote</span>
                                    </div>
                                    <p className="text-slate-700 font-medium italic leading-relaxed text-sm relative z-10">
                                        "{trip.description || `Je me rends à ${trip.to_city}. Trajet calme et sécurisé. N'hésitez pas à réserver !`}"
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Reviews Card */}
                        <div className="bg-white rounded-3xl p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 mb-20 md:mb-0">
                            <div className="flex justify-between items-center mb-6">
                                <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                                    <span className="w-8 h-8 rounded-full bg-yellow-50 text-yellow-500 flex items-center justify-center">
                                        <span className="material-symbols-outlined text-lg fill-1">star</span>
                                    </span>
                                    Avis passagers
                                </h3>
                            </div>
                            <div className="grid md:grid-cols-2 gap-6">
                                {reviews && reviews.length > 0 ? reviews.map((review: any, idx: number) => (
                                    <div key={idx} className="bg-slate-50 p-5 rounded-2xl border border-slate-100">
                                        <div className="flex justify-between items-start mb-3">
                                            <div className="flex items-center gap-3">
                                                <img className="w-8 h-8 rounded-full object-cover border border-white shadow-sm" src={review.reviewer_avatar || `https://ui-avatars.com/api/?name=${review.reviewer_name}`} alt={review.reviewer_name} />
                                                <div>
                                                    <p className="font-bold text-slate-900 text-xs">{review.reviewer_name}</p>
                                                    <p className="text-[10px] text-slate-400 font-bold uppercase">{format(new Date(review.created_at), 'MMM yyyy')}</p>
                                                </div>
                                            </div>
                                            <div className="flex text-yellow-400 text-xs">
                                                {[...Array(5)].map((_, i) => (
                                                    <span key={i} className={`material-symbols-outlined text-sm ${i < review.rating ? 'fill-1' : 'text-slate-200'}`}>star</span>
                                                ))}
                                            </div>
                                        </div>
                                        <p className="text-slate-600 text-xs font-medium leading-relaxed">"{review.comment}"</p>
                                    </div>
                                )) : (
                                    <div className="col-span-2 text-center py-12 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                                        <span className="material-symbols-outlined text-4xl text-slate-300 mb-2">rate_review</span>
                                        <p className="text-slate-500 font-medium text-sm">Aucun avis pour ce conducteur pour le moment.</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* RIGHT COLUMN - Sticky Booking Panel */}
                    <div className="w-full lg:w-[35%] order-1 lg:order-2">
                        <div className="sticky top-28">
                            <div className="bg-white/90 backdrop-blur-xl rounded-3xl shadow-2xl ring-1 ring-slate-900/5 overflow-hidden">

                                {/* Route Timeline */}
                                <div className="p-8 relative">
                                    <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-brand-green/20 via-brand-green to-brand-green/20"></div>

                                    <div className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-6 flex items-center gap-2">
                                        <span className="w-2 h-2 rounded-full bg-brand-green"></span>
                                        {format(new Date(trip.departure_time), 'EEEE d MMMM', { locale: fr })}
                                    </div>

                                    <div className="relative pl-3">
                                        {/* Vertical Line */}
                                        <div className="absolute left-[7px] top-3 bottom-3 w-[2px] bg-gradient-to-b from-brand-green/20 via-slate-200 to-brand-orange/20 rounded-full"></div>

                                        {/* Departure */}
                                        <div className="flex gap-5 relative mb-8 group">
                                            <div className="pt-1 z-10 relative">
                                                <div className="w-4 h-4 rounded-full border-[3px] border-white bg-brand-green shadow-md ring-2 ring-brand-green/20 transition-transform group-hover:scale-110"></div>
                                            </div>
                                            <div>
                                                <div className="flex flex-col">
                                                    <span className="text-3xl font-black text-slate-900 leading-none mb-1">{format(new Date(trip.departure_time), 'HH:mm')}</span>
                                                    <span className="text-lg font-bold text-slate-700">{trip.from_city}</span>
                                                </div>
                                                <div className="inline-flex items-center gap-1.5 mt-2 text-slate-500 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-100">
                                                    <span className="material-symbols-outlined text-sm text-brand-green">location_on</span>
                                                    <span className="text-xs font-bold">{trip.pickup_address || 'Point de RDV standard'}</span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Duration */}
                                        <div className="flex gap-5 relative mb-8 pl-9">
                                            <div className="text-slate-400 font-bold text-[10px] uppercase tracking-wider bg-white px-2 py-1 rounded-full border border-slate-100 shadow-sm flex items-center gap-1 w-fit">
                                                <span className="material-symbols-outlined text-sm">schedule</span>
                                                {trip.est_duration ? `${Math.floor(trip.est_duration / 60)}h ${trip.est_duration % 60}m` : '3h 30m'} de route
                                            </div>
                                        </div>

                                        {/* Arrival */}
                                        <div className="flex gap-5 relative group">
                                            <div className="pt-1 z-10">
                                                <div className="w-4 h-4 rounded-full border-[3px] border-white bg-brand-orange shadow-md ring-2 ring-brand-orange/20 transition-transform group-hover:scale-110"></div>
                                            </div>
                                            <div>
                                                <div className="flex flex-col">
                                                    <span className="text-3xl font-black text-slate-300 leading-none mb-1">--:--</span>
                                                    <span className="text-lg font-bold text-slate-700">{trip.to_city}</span>
                                                </div>
                                                {trip.dropoff_address && (
                                                    <div className="inline-flex items-center gap-1.5 mt-2 text-slate-500 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-100">
                                                        <span className="material-symbols-outlined text-sm text-brand-orange">flag</span>
                                                        <span className="text-xs font-bold">{trip.dropoff_address}</span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="mt-8 pt-6 border-t border-slate-100 flex justify-center">
                                        <button className="text-brand-green font-bold text-xs hover:text-brand-dark transition-colors flex items-center gap-2 group">
                                            <span className="w-8 h-8 rounded-full bg-brand-light flex items-center justify-center group-hover:scale-110 transition-transform">
                                                <span className="material-symbols-outlined text-lg">map</span>
                                            </span>
                                            Voir l'itinéraire sur la carte
                                        </button>
                                    </div>
                                </div>

                                {/* Booking Actions */}
                                <div className="p-8 bg-slate-50/50">
                                    <div className="flex items-center justify-between mb-8 bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
                                        <div className="flex flex-col">
                                            <span className="text-xs font-bold text-slate-400 uppercase">Prix total</span>
                                            <div className="flex items-baseline gap-1">
                                                <span className="text-3xl font-black text-brand-green tracking-tight">{trip.price_per_seat * seats}</span>
                                                <span className="text-sm font-bold text-slate-500">DA</span>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <div className="text-xs font-bold text-slate-400 uppercase mb-1">Passagers</div>
                                            <div className="flex items-center bg-slate-100 rounded-lg p-1">
                                                <button
                                                    onClick={() => setSeats(Math.max(1, seats - 1))}
                                                    className="w-7 h-7 rounded-md bg-white shadow-sm text-slate-600 flex items-center justify-center hover:text-brand-green disabled:opacity-50"
                                                    disabled={seats <= 1}
                                                >
                                                    <span className="material-symbols-outlined text-sm">remove</span>
                                                </button>
                                                <span className="w-8 text-center font-bold text-slate-900">{seats}</span>
                                                <button
                                                    onClick={() => setSeats(Math.min(trip.available_seats, seats + 1))}
                                                    className="w-7 h-7 rounded-md bg-white shadow-sm text-slate-600 flex items-center justify-center hover:text-brand-green disabled:opacity-50"
                                                    disabled={seats >= trip.available_seats}
                                                >
                                                    <span className="material-symbols-outlined text-sm">add</span>
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    <button
                                        onClick={handleBooking}
                                        disabled={trip.available_seats === 0}
                                        className={`w-full py-4 rounded-xl bg-slate-900 text-white font-bold text-lg shadow-xl shadow-slate-900/10 hover:bg-brand-green hover:shadow-brand-green/20 transform transition-all active:scale-95 flex items-center justify-center gap-3 ${trip.available_seats === 0 ? 'opacity-50 cursor-not-allowed' : ''}`}
                                    >
                                        {trip.available_seats === 0 ? 'Complet' : 'Réserver ce trajet'}
                                        <span className="material-symbols-outlined">arrow_forward</span>
                                    </button>

                                    <div className="mt-6 flex items-start gap-3 p-3 rounded-xl bg-blue-50/50 border border-blue-100">
                                        <span className="material-symbols-outlined text-blue-500 text-lg mt-0.5">verified_user</span>
                                        <p className="text-xs text-blue-900/70 font-medium leading-relaxed">
                                            Votre trajet est assuré. L'identité du conducteur a été vérifiée par notre équipe.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </main>

            {/* Mobile Booking Bar */}
            <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-slate-200 p-4 z-50 shadow-[0_-5px_20px_-5px_rgba(0,0,0,0.1)]">
                <div className="flex items-center justify-between gap-4 max-w-7xl mx-auto">
                    <div>
                        <div className="flex items-baseline">
                            <span className="text-2xl font-extrabold text-slate-900">{trip.price_per_seat}</span>
                            <span className="text-sm font-bold text-slate-500 ml-1">DA</span>
                        </div>
                        <div className="text-xs text-brand-orange font-bold flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-brand-orange"></span>
                            {trip.available_seats} places restantes
                        </div>
                    </div>
                    <button
                        onClick={handleBooking}
                        disabled={trip.available_seats === 0}
                        className={`flex-1 py-3 px-6 rounded-xl bg-slate-900 text-white font-bold shadow-lg shadow-slate-900/20 text-center ${trip.available_seats === 0 ? 'opacity-50 cursor-not-allowed bg-gray-500' : ''}`}
                    >
                        {trip.available_seats === 0 ? 'Complet' : 'Réserver'}
                    </button>
                </div>
            </div>

            {/* FOOTER */}
            <footer className="bg-white border-t border-slate-200/60 pt-16 pb-12 mt-12 mb-20 lg:mb-0 relative z-10">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex flex-col md:flex-row justify-between items-center gap-6">
                        <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-brand-green flex items-center justify-center text-white shadow-sm">
                                <span className="material-symbols-outlined text-lg">commute</span>
                            </div>
                            <span className="text-xl font-bold text-slate-900 tracking-tight">Roh<span className="text-brand-green">Win</span>Bghit</span>
                        </div>
                        <div className="text-sm text-slate-400 font-medium bg-slate-50 px-4 py-2 rounded-full border border-slate-100">
                            © 2026 RohWinBghit Inc. <span className="mx-2">•</span> Fait avec ❤️ en Algérie
                        </div>
                    </div>
                </div>
            </footer>
        </div>
    );
};

export default TripDetails;
