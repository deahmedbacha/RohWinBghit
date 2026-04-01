import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { tripsApi, bookingsApi, wilayasApi } from '../../services/api';
import ConfirmModal from '../../components/common/ConfirmModal';
import DateUtil from '../../utils/dateUtil';
import { toast } from 'react-hot-toast';
import { cn } from '@/utils/cn';
import { motion, AnimatePresence } from 'framer-motion';
import { resolveMediaUrl } from '../../utils/media';

const TripManagement = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const [showCancelModal, setShowCancelModal] = useState(false);
    const [cancelReason, setCancelReason] = useState('');
    const [isCancelling, setIsCancelling] = useState(false);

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
                toast.success('Réservation acceptée ! ✅', {
                    style: { borderRadius: '1rem', background: '#00A651', color: '#fff' }
                });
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

    const handleCancelTrip = async () => {
        if (!cancelReason.trim()) {
            toast.error('Veuillez indiquer un motif d\'annulation');
            return;
        }
        setIsCancelling(true);
        try {
            await tripsApi.cancel(id!, cancelReason);
            toast.success('Trajet annulé avec succès');
            navigate('/driver/my-trips');
        } catch (error: any) {
            toast.error(error.response?.data?.message || 'Erreur lors de l\'annulation');
        } finally {
            setIsCancelling(false);
            setShowCancelModal(false);
        }
    };

    if (tripLoading || bookingsLoading) return (
        <div className="flex flex-col items-center justify-center min-h-[500px] gap-8 bg-white/40 dark:bg-slate-900/40 backdrop-blur-2xl rounded-[3rem] border border-white/50 dark:border-white/5 shadow-2xl dark:shadow-none relative overflow-hidden">
            <div className="absolute inset-0 zellige-pattern opacity-[0.02]"></div>
            <div className="relative">
                <div className="w-20 h-20 border-[6px] border-brand-green/10 border-t-brand-green rounded-full animate-spin"></div>
                <div className="absolute inset-0 flex items-center justify-center">
                    <span className="material-symbols-outlined text-brand-green animate-pulse">settings</span>
                </div>
            </div>
            <p className="text-[11px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.4em]">Chargement de la gestion...</p>
        </div>
    );

    if (!trip) return (
        <div className="flex flex-col items-center justify-center min-h-[500px] bg-white/40 dark:bg-slate-900/40 backdrop-blur-2xl rounded-[3rem] border border-white/50 dark:border-white/5 shadow-2xl dark:shadow-none relative overflow-hidden group">
            <div className="absolute inset-0 zellige-pattern opacity-[0.02]"></div>
            <div className="w-24 h-24 bg-slate-100 dark:bg-slate-800 rounded-3xl flex items-center justify-center shadow-inner mb-6 group-hover:rotate-6 transition-transform">
                <span className="material-symbols-outlined text-5xl text-slate-300 dark:text-slate-600">search_off</span>
            </div>
            <p className="text-xl font-black text-slate-900 dark:text-white tracking-tight">Trajet introuvable ou expiré</p>
            <button
                onClick={() => navigate('/driver/my-trips')}
                className="mt-8 px-8 py-3 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-black uppercase text-[10px] tracking-widest rounded-xl hover:bg-brand-green hover:text-white dark:hover:bg-brand-green transition-all"
            >
                Retourner aux trajets
            </button>
        </div>
    );

    // Helpers to safely extract fields from nested trip object
    const fromWilayaId = trip.from?.wilayaId ?? trip.from_wilaya_id;
    const fromCity = trip.from?.city ?? trip.from_city;
    const toWilayaId = trip.to?.wilayaId ?? trip.to_wilaya_id;
    const toCity = trip.to?.city ?? trip.to_city;
    const departureTime = trip.departure?.time ?? trip.departure_time;
    const availableSeats = trip.seats?.available ?? trip.available_seats ?? 0;
    const totalSeats = trip.seats?.total ?? trip.total_seats ?? 4;
    const pricePerSeat = trip.pricing?.perSeat ?? trip.price_per_seat ?? 0;
    const status = trip.status;

    const getWilayaName = (code: number) => {
        if (!wilayas || !code) return '';
        const wilaya = wilayas.find((w: any) => w.code == code);
        return wilaya ? wilaya.name : code;
    };

    const confirmedBookings = bookings?.filter((b: any) => b.status === 'confirmed') || [];
    const getBookingSeats = (b: any) => b.numSeats ?? b.seats ?? b.num_seats ?? 0;
    const bookedSeatsCount = confirmedBookings.reduce((acc: number, b: any) => acc + getBookingSeats(b), 0);
    const totalRevenue = pricePerSeat * bookedSeatsCount;

    const containerVariants = {
        hidden: { opacity: 0 },
        visible: { opacity: 1, transition: { staggerChildren: 0.1 } }
    };

    const itemVariants = {
        hidden: { y: 20, opacity: 0 },
        visible: { y: 0, opacity: 1 }
    };

    return (
        <motion.div
            initial="hidden"
            animate="visible"
            variants={containerVariants}
            className="space-y-16 pb-20"
        >
            {/* Header & Controls */}
            <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-10">
                <div className="space-y-4">
                    <button
                        onClick={() => navigate(-1)}
                        className="group flex items-center gap-3 text-slate-400 dark:text-slate-500 hover:text-slate-900 dark:hover:text-white transition-all mb-4 px-4 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 w-fit rounded-full"
                    >
                        <span className="material-symbols-outlined text-lg font-black group-hover:-translate-x-1 transition-transform">arrow_back</span>
                        <span className="text-[10px] font-black uppercase tracking-[0.2em]">Retour au planning</span>
                    </button>
                    <h1 className="text-5xl font-black text-slate-900 dark:text-white tracking-tighter leading-tight">
                        Gestion de l'Expédition
                    </h1>
                    <p className="text-xl text-slate-500 dark:text-slate-400 font-medium max-w-2xl leading-relaxed">
                        Contrôlez les demandes de réservation et communiquez avec vos passagers pour ce trajet.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-4 xl:gap-6">
                    <div className="px-6 py-4 bg-white/60 dark:bg-slate-800/60 backdrop-blur-xl border border-white/50 dark:border-white/5 rounded-2xl shadow-sm dark:shadow-none text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500">
                        ID: #{id?.slice(-6).toUpperCase()}
                    </div>
                    {(status === 'active' || status === 'scheduled') && (
                        <button
                            onClick={() => setShowCancelModal(true)}
                            className="px-8 py-4 bg-red-50 dark:bg-red-500/10 text-red-500 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] hover:bg-red-500 hover:text-white transition-all border border-red-100 dark:border-red-500/20 shadow-lg dark:shadow-none shadow-red-500/10 active:scale-95 flex items-center gap-2"
                        >
                            <span className="material-symbols-outlined text-sm">cancel</span>
                            Annuler le trajet
                        </button>
                    )}
                </div>
            </div>

            {/* Trip Summary Card */}
            <motion.div variants={itemVariants} className="bg-slate-900 dark:bg-slate-950 rounded-[3rem] p-8 lg:p-12 text-white relative overflow-hidden shadow-2xl dark:shadow-none border border-white/5">
                <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-brand-green/20 dark:bg-brand-green/10 rounded-full blur-[140px] -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>
                
                <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
                    <div className="lg:col-span-8 flex flex-col md:flex-row items-center gap-12">
                        <div className="text-center md:text-left w-full">
                            <p className="text-[10px] font-black uppercase tracking-[0.4em] text-white/40 mb-4 bg-white/5 inline-block px-3 py-1 rounded-md">Itinéraire</p>
                            <div className="flex flex-col md:flex-row items-center md:items-baseline gap-4 md:gap-6">
                                <h2 className="text-4xl md:text-5xl font-black tracking-tighter leading-tight truncate max-w-xs">{getWilayaName(fromWilayaId) || fromCity}</h2>
                                <span className="material-symbols-outlined text-brand-green text-3xl md:mx-4">arrow_forward</span>
                                <h2 className="text-4xl md:text-5xl font-black tracking-tighter leading-tight truncate max-w-xs">{getWilayaName(toWilayaId) || toCity}</h2>
                            </div>
                            
                            <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 mt-8">
                                <div className="flex flex-col gap-1 items-center md:items-start bg-white/10 px-5 py-3 rounded-2xl border border-white/5">
                                    <span className="text-[9px] font-black uppercase tracking-widest text-white/50">Départ</span>
                                    <span className="text-sm font-black tracking-widest text-white">
                                        {departureTime ? DateUtil.format(departureTime, 'EEEE dd MMMM') : '--'}
                                    </span>
                                </div>
                                <div className="flex flex-col gap-1 items-center md:items-start bg-brand-green px-5 py-3 rounded-2xl text-slate-950 shadow-lg shadow-brand-green/20">
                                    <span className="text-[9px] font-black uppercase tracking-widest opacity-60">Heure</span>
                                    <span className="text-sm font-black tracking-widest">
                                        {departureTime ? DateUtil.formatTime(departureTime) : '--:--'}
                                    </span>
                                </div>
                                <div className={cn(
                                    "flex flex-col gap-1 items-center md:items-start px-5 py-3 rounded-2xl border",
                                    status === 'completed'
                                        ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
                                        : status === 'cancelled'
                                            ? "bg-red-500/20 text-red-400 border-red-500/30"
                                            : "bg-white/5 text-brand-green border-brand-green/30"
                                )}>
                                    <span className="text-[9px] font-black uppercase tracking-widest opacity-60">Statut</span>
                                    <span className="text-sm font-black tracking-widest">
                                        {status === 'active' || status === 'scheduled' ? 'Actif' :
                                            status === 'completed' ? 'Terminé' : 'Annulé'}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="lg:col-span-4 flex items-center justify-center lg:justify-end gap-10 border-t lg:border-t-0 lg:border-l border-white/10 pt-10 lg:pt-0">
                        <div className="text-center group">
                            <p className="text-[10px] font-black uppercase tracking-widest text-white/40 mb-2">Recettes Totales</p>
                            <p className="text-4xl font-black text-brand-green tabular-nums tracking-tighter group-hover:scale-105 transition-transform">
                                {totalRevenue.toLocaleString()} <span className="text-sm text-white/30 font-bold ml-1">DZD</span>
                            </p>
                        </div>
                        <div className="w-px h-16 bg-white/10"></div>
                        <div className="text-center group">
                            <p className="text-[10px] font-black uppercase tracking-widest text-white/40 mb-2">Occupation</p>
                            <div className="flex items-baseline justify-center gap-1 group-hover:scale-105 transition-transform">
                                <span className="text-4xl font-black text-white tabular-nums tracking-tighter">{bookedSeatsCount}</span>
                                <span className="text-xl font-black text-white/30 tabular-nums">/ {totalSeats}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </motion.div>

            {/* Passenger List */}
            <div className="grid grid-cols-1 gap-8">
                <div className="flex items-center gap-4 px-2">
                    <div className="w-1.5 h-8 bg-brand-green rounded-full shadow-lg shadow-brand-green/50"></div>
                    <h2 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-[0.3em]">Passagers & Réservations</h2>
                </div>

                <div className="grid grid-cols-1 gap-6">
                    {bookingsLoading ? (
                        <div className="py-20 flex justify-center"><div className="w-10 h-10 border-4 border-slate-200 dark:border-slate-700 border-t-brand-green rounded-full animate-spin"></div></div>
                    ) : bookings?.length === 0 ? (
                        <motion.div variants={itemVariants} className="bg-white/50 dark:bg-slate-800/30 backdrop-blur-2xl rounded-[3rem] p-16 lg:p-24 text-center border border-white/50 dark:border-white/5 shadow-2xl dark:shadow-none relative group overflow-hidden">
                            <div className="absolute inset-0 opacity-[0.03] zellige-pattern pointer-events-none group-hover:scale-105 transition-transform duration-1000"></div>
                            <div className="relative flex flex-col items-center z-10">
                                <div className="w-32 h-32 bg-slate-100 dark:bg-slate-800 text-slate-300 dark:text-slate-600 rounded-[2.5rem] flex items-center justify-center mb-10 shadow-inner group-hover:rotate-6 transition-transform">
                                    <span className="material-symbols-outlined text-6xl">person_search</span>
                                </div>
                                <h3 className="text-3xl font-black text-slate-900 dark:text-white mb-4 tracking-tighter uppercase">Aucune demande reçue</h3>
                                <p className="text-lg text-slate-500 dark:text-slate-400 font-medium max-w-md leading-relaxed">
                                    Partagez votre trajet sur vos réseaux sociaux pour attirer des passagers plus rapidement.
                                </p>
                            </div>
                        </motion.div>
                    ) : (
                        <AnimatePresence>
                            {bookings?.map((booking: any, index: number) => (
                                <motion.div
                                    key={booking.id}
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: index * 0.1 }}
                                    className="bg-white/70 dark:bg-slate-800/50 backdrop-blur-3xl rounded-[2.5rem] p-8 lg:p-10 shadow-xl dark:shadow-none border border-white/60 dark:border-white/5 hover:shadow-2xl dark:hover:border-white/10 hover:-translate-y-1 transition-all duration-500 group relative flex flex-col lg:flex-row lg:items-center gap-8 lg:gap-10 overflow-hidden"
                                >
                                    {/* Passenger Avatar & Info */}
                                    <div className="flex items-center gap-6 lg:w-1/3 min-w-0">
                                        <div className="w-20 h-20 lg:w-24 lg:h-24 rounded-3xl ring-4 ring-slate-50 dark:ring-slate-800 border-2 border-white dark:border-white/10 shadow-xl dark:shadow-none overflow-hidden shrink-0">
                                            <img
                                                src={(booking.passenger?.avatarUrl && booking.passenger.avatarUrl !== 'null' && booking.passenger.avatarUrl !== 'undefined') ? resolveMediaUrl(booking.passenger.avatarUrl) : `https://ui-avatars.com/api/?name=${encodeURIComponent(booking.passenger?.firstName || 'User')}&background=random`}
                                                alt="Avatar"
                                                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                                                onError={(e) => {
                                                    const target = e.target as HTMLImageElement;
                                                    target.onerror = null;
                                                    target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(booking.passenger?.firstName || 'User')}&background=random`;
                                                }}
                                            />
                                        </div>
                                        <div className="space-y-2 min-w-0">
                                            <h4 className="text-xl font-black text-slate-900 dark:text-white tracking-tight truncate">{booking.passenger?.firstName} {booking.passenger?.lastName}</h4>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="flex items-center gap-1 text-[10px] font-black text-amber-600 dark:text-amber-500 uppercase tracking-widest bg-amber-50 dark:bg-amber-500/10 border border-amber-100 dark:border-amber-500/20 px-2.5 py-1 rounded-lg">
                                                    <span className="material-symbols-outlined text-[14px]">star</span>
                                                    {(booking.passenger?.rating || 4.8).toFixed(1)}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Booking Details */}
                                    <div className="flex-1 flex flex-wrap gap-6 lg:gap-10 items-center justify-center lg:justify-start">
                                        <div className="text-center lg:text-left">
                                            <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1.5">Nombre de Sièges</p>
                                            <div className="flex items-center gap-2 justify-center lg:justify-start">
                                                <span className="material-symbols-outlined text-brand-green font-black">group</span>
                                                <span className="text-2xl font-black text-slate-900 dark:text-white tabular-nums tracking-tighter">{getBookingSeats(booking)}</span>
                                            </div>
                                        </div>
                                        <div className="h-10 w-px bg-slate-100 dark:bg-slate-700 hidden lg:block"></div>
                                        <div className="text-center lg:text-left">
                                            <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1.5">Montant à régler</p>
                                            <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums tracking-tighter">
                                                {(getBookingSeats(booking) * pricePerSeat).toLocaleString()} <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 ml-1">DZD</span>
                                            </p>
                                        </div>
                                        <div className="h-10 w-px bg-slate-100 dark:bg-slate-700 hidden lg:block"></div>
                                        <div className="flex flex-col items-center lg:items-start text-center lg:text-left gap-1.5">
                                            <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Statut Actuel</p>
                                            <span className={cn(
                                                "px-4 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-widest border flex items-center gap-1.5",
                                                booking.status === 'confirmed' ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-500/20" :
                                                    booking.status === 'rejected' ? "bg-red-50 dark:bg-red-500/10 text-red-500 dark:text-red-400 border-red-100 dark:border-red-500/20" :
                                                        "bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-100 dark:border-amber-500/20"
                                            )}>
                                                <span className="material-symbols-outlined text-[14px]">
                                                    {booking.status === 'confirmed' ? 'check_circle' : booking.status === 'rejected' ? 'cancel' : 'pending'}
                                                </span>
                                                {booking.status === 'confirmed' ? 'Confirmé' : booking.status === 'rejected' ? 'Refusé' : 'En Attente'}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Actions */}
                                    <div className="flex flex-row lg:flex-col items-stretch lg:items-end justify-between w-full lg:w-auto gap-3 shrink-0">
                                        {booking.status === 'pending' && (status === 'active' || status === 'scheduled') ? (
                                            <div className="flex items-center gap-3 w-full lg:w-auto">
                                                <button
                                                    onClick={() => updateStatusMutation.mutate({ bookingId: booking.id, status: 'rejected' })}
                                                    className="w-14 h-14 bg-red-50 dark:bg-red-500/10 text-red-500 rounded-2xl flex items-center justify-center hover:bg-red-500 hover:text-white transition-all shadow-md active:scale-95 border border-red-100 dark:border-red-500/20 shrink-0"
                                                    title="Refuser"
                                                >
                                                    <span className="material-symbols-outlined font-black">close</span>
                                                </button>
                                                <button
                                                    onClick={() => updateStatusMutation.mutate({ bookingId: booking.id, status: 'confirmed' })}
                                                    className="flex-1 lg:flex-none h-14 px-6 bg-brand-green text-slate-950 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] shadow-lg shadow-brand-green/20 hover:shadow-brand-green/40 hover:-translate-y-0.5 transition-all active:scale-95 flex items-center justify-center gap-2"
                                                >
                                                    <span className="material-symbols-outlined text-lg">check_circle</span>
                                                    Accepter
                                                </button>
                                            </div>
                                        ) : (
                                            <button
                                                onClick={() => navigate(`/driver/messages/${booking.passenger?.id}`)}
                                                className="w-full h-14 px-8 bg-slate-900 dark:bg-white text-white dark:text-slate-900 border border-slate-800 dark:border-white rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] shadow-xl dark:shadow-none hover:bg-brand-green hover:border-brand-green dark:hover:bg-brand-green dark:hover:text-white dark:hover:border-brand-green transition-all active:scale-95 flex items-center justify-center gap-2 group/msg"
                                            >
                                                <span className="material-symbols-outlined text-lg group-hover/msg:scale-110 transition-transform">chat</span>
                                                Contacter
                                            </button>
                                        )}
                                    </div>
                                </motion.div>
                            ))}
                        </AnimatePresence>
                    )}
                </div>
            </div>

            {/* Cancel Modal */}
            <AnimatePresence>
                {showCancelModal && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowCancelModal(false)} className="absolute inset-0 bg-slate-950/80 backdrop-blur-2xl" />
                        <motion.div initial={{ opacity: 0, scale: 0.9, y: 30 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: 30 }} className="relative bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-[3rem] w-full max-w-xl shadow-[0_50px_100px_-20px_rgba(0,0,0,0.5)] p-10 lg:p-12 overflow-hidden" >
                            <div className="space-y-8 relative z-10">
                                <div className="space-y-4 text-center">
                                    <div className="w-20 h-20 bg-red-50 dark:bg-red-500/10 text-red-500 rounded-3xl flex items-center justify-center mx-auto mb-6 border border-red-100 dark:border-red-500/20 shadow-xl shadow-red-500/5 dark:shadow-none animate-pulse">
                                        <span className="material-symbols-outlined text-5xl">warning</span>
                                    </div>
                                    <h3 className="text-3xl font-black text-slate-900 dark:text-white tracking-tighter">Annulation Critique</h3>
                                    <p className="text-slate-500 dark:text-slate-400 font-medium leading-relaxed">
                                        Cette action est irréversible. L'annulation impactera votre historique de fiabilité en tant que pilote.
                                    </p>
                                </div>

                                <div className="space-y-3">
                                    <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest pl-5">Motif obligatoire</label>
                                    <textarea
                                        value={cancelReason}
                                        onChange={(e) => setCancelReason(e.target.value)}
                                        className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-[2rem] p-6 lg:p-8 text-sm font-medium text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:border-red-500 dark:focus:border-red-500 outline-none transition-all h-32 resize-none placeholder:text-slate-400/50 dark:placeholder:text-slate-600 focus:ring-4 focus:ring-red-500/10"
                                        placeholder="Ex: Panne mécanique, imprévu majeur..."
                                    />
                                </div>

                                <div className="flex gap-4 pt-4">
                                    <button onClick={() => setShowCancelModal(false)} className="flex-1 h-14 xl:h-16 py-4 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[10px] font-black uppercase tracking-[0.2em] hover:bg-slate-200 dark:hover:bg-slate-700 transition-all border border-transparent dark:border-white/5">
                                        Retour
                                    </button>
                                    <button
                                        onClick={handleCancelTrip}
                                        disabled={isCancelling || !cancelReason.trim()}
                                        className="flex-1 h-14 xl:h-16 py-4 rounded-2xl bg-red-500 text-white text-[10px] font-black uppercase tracking-[0.2em] shadow-lg shadow-red-500/20 hover:bg-red-600 hover:shadow-red-500/40 hover:-translate-y-0.5 active:translate-y-0 transition-all disabled:opacity-50 disabled:hover:translate-y-0"
                                    >
                                        {isCancelling ? 'En cours...' : 'Confirmer'}
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </motion.div>
    );
};

export default TripManagement;
