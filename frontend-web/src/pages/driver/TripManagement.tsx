import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { tripsApi, bookingsApi, wilayasApi } from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import DateUtil from '../../utils/dateUtil';
import { toast } from 'react-hot-toast';
import { cn } from '@/utils/cn';
import { motion, AnimatePresence } from 'framer-motion';

const TripManagement = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const { data: trip, isLoading: tripLoading } = useQuery({
        queryKey: ['trip-manage', id],
        queryFn: async () => {
            const response = await tripsApi.getById(id!);
            return response.data.data;
        },
        enabled: !!id
    });

    const { data: bookings, isLoading: bookingsLoading } = useQuery({
        queryKey: ['trip-bookings', id],
        queryFn: async () => {
            const response = await bookingsApi.getByTrip(id!);
            return response.data.data;
        },
        enabled: !!id
    });

    const { data: wilayas } = useQuery({
        queryKey: ['wilayas'],
        queryFn: async () => {
            const response = await wilayasApi.getAll();
            return response.data.data;
        }
    });

    const updateStatusMutation = useMutation({
        mutationFn: ({ bookingId, status }: { bookingId: string, status: string }) =>
            bookingsApi.updateStatus(bookingId, status),
        onSuccess: (_response, variables) => {
            if (variables.status === 'confirmed') {
                toast.success('Réservation acceptée ! ✅');
            } else {
                toast.success(`Réservation ${variables.status === 'rejected' ? 'refusée' : 'mise à jour'}`);
            }
            queryClient.invalidateQueries({ queryKey: ['trip-bookings', id] });
            queryClient.invalidateQueries({ queryKey: ['trip-manage', id] });
        },
        onError: (error: any) => {
            const message = error.response?.data?.message || 'Erreur lors de la mise à jour';
            toast.error(message);
        }
    });

    if (tripLoading || bookingsLoading) return <LoadingSpinner fullScreen />;
    if (!trip) return (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-[3rem] border border-slate-100 shadow-soft">
            <span className="material-symbols-outlined text-6xl text-slate-200 mb-4">search_off</span>
            <p className="text-xl font-black text-slate-900 tracking-tight">Trajet non trouvé</p>
            <button onClick={() => navigate('/driver/my-trips')} className="mt-6 text-brand-green font-black uppercase text-[10px] tracking-widest hover:underline">Retourner aux trajets</button>
        </div>
    );

    const getWilayaName = (code: number) => {
        return wilayas?.find((w: any) => w.code == code)?.name || code;
    };

    return (
        <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-700">
            {/* Header with Navigation */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
                <div>
                    <button
                        onClick={() => navigate(-1)}
                        className="group flex items-center gap-2 text-slate-400 hover:text-slate-900 transition-colors mb-4"
                    >
                        <span className="material-symbols-outlined text-sm font-black group-hover:-translate-x-1 transition-transform">arrow_back</span>
                        <span className="text-[10px] font-black uppercase tracking-widest">Retour au planning</span>
                    </button>
                    <h1 className="text-4xl font-black text-slate-900 tracking-tight mb-2">Gestion Passagers</h1>
                    <p className="text-slate-500 font-medium">Suivi en temps réel de vos réservations pour ce trajet.</p>
                </div>

                <div className="flex items-center gap-4">
                    <button
                        onClick={async () => {
                            const reason = window.prompt('Raison de l\'annulation (vos passagers seront informés) :');
                            if (reason) {
                                try {
                                    await tripsApi.cancel(trip.id, reason);
                                    toast.success('Trajet annulé');
                                    navigate('/driver/my-trips');
                                } catch (error) {
                                    toast.error('Erreur lors de l\'annulation');
                                }
                            }
                        }}
                        className="px-6 py-3 bg-red-50 text-red-500 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-red-100 transition-all border border-red-100"
                    >
                        Annuler le trajet
                    </button>
                </div>
            </div>

            {/* Trip Summary Card */}
            <div className="bg-white rounded-[3rem] p-10 border border-slate-100 shadow-soft relative overflow-hidden group">
                <div className="absolute inset-0 opacity-[0.03] zellige-pattern pointer-events-none group-hover:scale-105 transition-transform duration-1000"></div>
                <div className="relative z-10 flex flex-col lg:flex-row gap-12">
                    <div className="flex-1 space-y-8">
                        <div className="flex items-center gap-6">
                            <div className="w-20 h-20 rounded-[2rem] bg-slate-900 flex flex-col items-center justify-center text-white shadow-xl">
                                <span className="text-2xl font-black tabular-nums">{DateUtil.format(trip.departure_time, 'dd')}</span>
                                <span className="text-[10px] font-black uppercase tracking-widest opacity-60">{DateUtil.format(trip.departure_time, 'MMM')}</span>
                            </div>
                            <div>
                                <div className="flex items-center gap-3 mb-1">
                                    <h2 className="text-2xl font-black text-slate-900 tracking-tight">
                                        {getWilayaName(trip.from_wilaya_id)} <span className="text-brand-green">→</span> {getWilayaName(trip.to_wilaya_id)}
                                    </h2>
                                    <span className={cn(
                                        "px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border",
                                        trip.status === 'active' ? "bg-green-50 text-brand-green border-green-100" : "bg-red-50 text-red-500 border-red-100"
                                    )}>
                                        {trip.status === 'active' ? 'En Ligne' : 'Annulé'}
                                    </span>
                                </div>
                                <p className="text-slate-400 font-medium">Départ à {DateUtil.formatTime(trip.departure_time)} • {trip.from_city}</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                            <div className="p-6 bg-slate-50 rounded-[2rem] border border-slate-50">
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Places totales</p>
                                <p className="text-2xl font-black text-slate-900 tabular-nums">{trip.total_seats}</p>
                            </div>
                            <div className="p-6 bg-slate-50 rounded-[2rem] border border-slate-50">
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Places restantes</p>
                                <p className="text-2xl font-black text-brand-orange tabular-nums">{trip.available_seats}</p>
                            </div>
                            <div className="p-6 bg-slate-50 rounded-[2rem] border border-slate-50">
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Prix / Siège</p>
                                <p className="text-2xl font-black text-brand-green tabular-nums">{trip.price_per_seat.toLocaleString()} <span className="text-xs">DZD</span></p>
                            </div>
                        </div>
                    </div>

                    <div className="lg:w-80 lg:border-l lg:border-slate-50 lg:pl-12 flex flex-col justify-center">
                        <div className="space-y-6">
                            <div>
                                <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest mb-4">Revenus Estimés</p>
                                <p className="text-5xl font-black text-slate-900 tracking-tighter tabular-nums">
                                    {((trip.total_seats - trip.available_seats) * trip.price_per_seat).toLocaleString()}
                                    <span className="text-lg ml-2 font-black text-slate-300">DZD</span>
                                </p>
                            </div>
                            <div className="pt-6 border-t border-slate-50 flex items-center gap-3">
                                <div className="flex -space-x-2">
                                    {[...Array(Math.max(0, trip.total_seats - trip.available_seats))].map((_, i) => (
                                        <div key={i} className="w-10 h-10 rounded-full border-4 border-white bg-slate-100 flex items-center justify-center">
                                            <span className="material-symbols-outlined text-slate-300 text-sm">person</span>
                                        </div>
                                    ))}
                                </div>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                    {trip.total_seats - trip.available_seats} passagers confirmés
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Reservations Section */}
            <div>
                <div className="flex items-center justify-between mb-8">
                    <h3 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-3">
                        <span className="material-symbols-outlined text-brand-green font-black">group</span>
                        Demandes de Réservation
                    </h3>
                    <div className="px-4 py-2 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-xl">
                        {bookings?.length || 0} Total
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-6">
                    <AnimatePresence mode="popLayout">
                        {bookings && bookings.length > 0 ? (
                            bookings.map((booking: any) => (
                                <motion.div
                                    layout
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, x: -20 }}
                                    key={booking.id}
                                    className="bg-white rounded-[2.5rem] p-8 border border-slate-100 shadow-soft hover:shadow-2xl transition-all group flex flex-col md:flex-row items-center gap-10 relative overflow-hidden"
                                >
                                    {/* Status Indicator Line */}
                                    <div className={cn(
                                        "absolute left-0 top-0 bottom-0 w-2",
                                        booking.status === 'confirmed' ? "bg-brand-green" :
                                            booking.status === 'pending' ? "bg-brand-orange" : "bg-red-500"
                                    )}></div>

                                    {/* Passenger Identity */}
                                    <div className="flex items-center gap-6 flex-1">
                                        <div className="relative">
                                            <div className="absolute inset-0 bg-brand-green/20 rounded-[2rem] blur-xl opacity-0 group-hover:opacity-100 transition-opacity"></div>
                                            <img
                                                src={booking.passenger?.avatar_url || `https://ui-avatars.com/api/?name=${booking.passenger?.first_name}+${booking.passenger?.last_name}&background=random`}
                                                alt="Passenger"
                                                className="relative w-20 h-20 rounded-[2rem] object-cover ring-4 ring-white shadow-xl"
                                            />
                                            {booking.status === 'confirmed' && (
                                                <div className="absolute -bottom-1 -right-1 w-8 h-8 bg-brand-green text-white rounded-full flex items-center justify-center border-4 border-white shadow-lg">
                                                    <span className="material-symbols-outlined text-sm font-black">check</span>
                                                </div>
                                            )}
                                        </div>
                                        <div>
                                            <h4 className="text-xl font-black text-slate-900 tracking-tight capitalize">{booking.passenger?.first_name} {booking.passenger?.last_name}</h4>
                                            <div className="flex items-center gap-3 mt-2">
                                                <div className="flex items-center gap-1 px-3 py-1 bg-slate-50 rounded-lg text-slate-400 font-black text-[9px] uppercase tracking-widest border border-slate-100">
                                                    <span className="material-symbols-outlined text-xs">group</span>
                                                    {booking.num_seats} Places
                                                </div>
                                                <div className="flex items-center gap-1 px-3 py-1 bg-green-50 rounded-lg text-brand-green font-black text-[9px] uppercase tracking-widest border border-green-100 italic">
                                                    {parseFloat(booking.total_price).toLocaleString()} DZD
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Decision Actions */}
                                    <div className="flex flex-wrap justify-center gap-3">
                                        {booking.status === 'pending' && (
                                            <>
                                                <button
                                                    onClick={() => {
                                                        if (trip.available_seats < booking.num_seats) {
                                                            toast.error('Nombre de places insuffisant !');
                                                            return;
                                                        }
                                                        updateStatusMutation.mutate({ bookingId: booking.id, status: 'confirmed' });
                                                    }}
                                                    disabled={updateStatusMutation.isPending}
                                                    className="px-8 py-4 bg-brand-green text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-brand-green/20 hover:scale-[1.05] active:scale-95 transition-all flex items-center gap-2"
                                                >
                                                    <span className="material-symbols-outlined text-sm font-black">check_circle</span>
                                                    Accepter
                                                </button>
                                                <button
                                                    onClick={() => updateStatusMutation.mutate({ bookingId: booking.id, status: 'rejected' })}
                                                    disabled={updateStatusMutation.isPending}
                                                    className="px-8 py-4 bg-white text-slate-400 rounded-2xl text-[10px] font-black uppercase tracking-widest border border-slate-100 hover:bg-red-50 hover:text-red-500 hover:border-red-100 transition-all flex items-center gap-2"
                                                >
                                                    <span className="material-symbols-outlined text-sm font-black">close</span>
                                                    Refuser
                                                </button>
                                            </>
                                        )}

                                        <div className="flex items-center gap-3">
                                            <span className={cn(
                                                "px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest border shadow-sm",
                                                booking.status === 'confirmed' ? "bg-green-50 text-brand-green border-green-100" :
                                                    booking.status === 'pending' ? "bg-amber-50 text-amber-600 border-amber-100" :
                                                        "bg-red-50 text-red-500 border-red-100"
                                            )}>
                                                {booking.status === 'confirmed' ? 'Confirmée' :
                                                    booking.status === 'pending' ? 'En Attente' : 'Annulée'}
                                            </span>

                                            <button
                                                onClick={() => navigate(`/driver/messages/${booking.passenger_id}`)}
                                                className="w-14 h-14 rounded-2xl bg-white border border-slate-100 flex items-center justify-center text-slate-400 hover:text-brand-orange hover:border-brand-orange/30 hover:shadow-xl transition-all transition-all shadow-soft"
                                            >
                                                <span className="material-symbols-outlined font-black">chat</span>
                                            </button>
                                        </div>
                                    </div>
                                </motion.div>
                            ))
                        ) : (
                            <div className="py-32 text-center bg-white rounded-[4rem] border border-slate-100 border-dashed relative overflow-hidden group">
                                <div className="absolute inset-0 opacity-[0.02] zellige-pattern pointer-events-none group-hover:rotate-6 transition-transform duration-1000"></div>
                                <div className="relative z-10">
                                    <div className="w-24 h-24 bg-slate-50 rounded-[2.5rem] flex items-center justify-center mx-auto mb-8 shadow-soft">
                                        <span className="material-symbols-outlined text-5xl text-slate-200">sentiment_dissatisfied</span>
                                    </div>
                                    <h4 className="text-xl font-black text-slate-900 tracking-tight mb-2">Pas encore de réservations</h4>
                                    <p className="text-slate-400 font-medium max-w-xs mx-auto text-sm leading-relaxed">
                                        Votre trajet est en ligne. Les passagers pourront vous contacter dès qu'ils le verront !
                                    </p>
                                </div>
                            </div>
                        )}
                    </AnimatePresence>
                </div>
            </div>
        </div>
    );
};

export default TripManagement;
