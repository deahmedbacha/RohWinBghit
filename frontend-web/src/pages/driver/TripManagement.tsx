import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { tripsApi, bookingsApi, wilayasApi } from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ConfirmModal from '@components/common/ConfirmModal';
import DateUtil from '../../utils/dateUtil';
import { toast } from 'react-hot-toast';
import { cn } from '@/utils/cn';
import { motion, AnimatePresence } from 'framer-motion';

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
        <div className="flex flex-col items-center justify-center min-h-[500px] gap-8 bg-white/40 backdrop-blur-2xl rounded-[3rem] border border-white shadow-2xl relative overflow-hidden">
            <div className="w-20 h-20 border-[6px] border-brand-green/10 border-t-brand-green rounded-full animate-spin"></div>
            <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.4em]">Chargement des passagers...</p>
        </div>
    );

    if (!trip) return (
        <div className="flex flex-col items-center justify-center py-32 bg-white rounded-[3rem] border border-slate-100 shadow-soft">
            <span className="material-symbols-outlined text-6xl text-slate-200 mb-6">search_off</span>
            <p className="text-xl font-black text-slate-900 tracking-tight">Trajet introuvable ou expiré</p>
            <button onClick={() => navigate('/driver/my-trips')} className="mt-8 px-8 py-3 bg-slate-100 text-slate-900 font-black uppercase text-[10px] tracking-widest rounded-xl hover:bg-slate-900 hover:text-white transition-all">Retourner aux trajets</button>
        </div>
    );

    const getWilayaName = (code: number) => {
        return wilayas?.find((w: any) => w.code == code)?.name || code;
    };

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
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-10">
                <div className="space-y-4">
                    <button
                        onClick={() => navigate(-1)}
                        className="group flex items-center gap-3 text-slate-400 hover:text-slate-900 transition-all mb-4 px-4 py-2 hover:bg-slate-100 w-fit rounded-full"
                    >
                        <span className="material-symbols-outlined text-lg font-black group-hover:-translate-x-1 transition-transform">arrow_back</span>
                        <span className="text-[10px] font-black uppercase tracking-[0.2em]">Retour au planning</span>
                    </button>
                    <h1 className="text-5xl font-black text-slate-900 tracking-tighter">Gestion de l'Expédition</h1>
                    <p className="text-xl text-slate-500 font-medium max-w-2xl leading-relaxed">
                        Contrôlez les demandes de réservation et communiquez avec vos passagers pour ce trajet.
                    </p>
                </div>

                <div className="flex items-center gap-6">
                    <div className="px-6 py-3 bg-white border border-slate-100 rounded-2xl shadow-sm text-[10px] font-black uppercase tracking-widest text-slate-400">
                        ID: #{id?.slice(-6).toUpperCase()}
                    </div>
                    <button
                        onClick={() => setShowCancelModal(true)}
                        className="h-16 px-10 bg-red-50 text-red-500 rounded-[1.5rem] text-[10px] font-black uppercase tracking-[0.2em] hover:bg-red-500 hover:text-white transition-all border border-red-100 shadow-xl shadow-red-500/5 active:scale-95"
                    >
                        Annuler le trajet
                    </button>
                </div>
            </div>

            {/* Trip Summary Card */}
            <motion.div variants={itemVariants} className="bg-slate-950 rounded-[3rem] p-12 text-white relative overflow-hidden shadow-2xl">
                <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-brand-green/20 rounded-full blur-[140px] -translate-y-1/2 translate-x-1/2"></div>
                <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
                    <div className="lg:col-span-8 flex flex-col md:flex-row items-center gap-12">
                        <div className="text-center md:text-left">
                            <p className="text-[10px] font-black uppercase tracking-[0.4em] text-white/40 mb-3">Itinéraire</p>
                            <h2 className="text-4xl font-black tracking-tighter leading-tight">
                                {getWilayaName(trip.from_wilaya_id)}
                                <span className="text-brand-green mx-6">→</span>
                                {getWilayaName(trip.to_wilaya_id)}
                            </h2>
                            <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 mt-6">
                                <span className="px-4 py-2 bg-white/10 rounded-xl text-xs font-black tracking-widest border border-white/10">
                                    {DateUtil.format(trip.departure_time, 'EEEE dd MMMM')}
                                </span>
                                <span className="px-4 py-2 bg-brand-green text-white rounded-xl text-xs font-black tracking-widest">
                                    {DateUtil.formatTime(trip.departure_time)}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="lg:col-span-4 flex items-center justify-center lg:justify-end gap-10 border-t lg:border-t-0 lg:border-l border-white/10 pt-10 lg:pt-0">
                        <div className="text-center">
                            <p className="text-[10px] font-black uppercase tracking-widest text-white/30 mb-2">Recettes Totales</p>
                            <p className="text-3xl font-black text-brand-green">{(trip.price_per_seat * (bookings?.filter((b: any) => b.status === 'confirmed').reduce((acc: number, b: any) => acc + b.seats, 0) || 0)).toLocaleString()} <span className="text-xs text-white/20">DZD</span></p>
                        </div>
                        <div className="text-center">
                            <p className="text-[10px] font-black uppercase tracking-widest text-white/30 mb-2">Occupation</p>
                            <div className="flex items-baseline gap-1">
                                <span className="text-4xl font-black text-white">{trip.total_seats - trip.available_seats}</span>
                                <span className="text-lg font-black text-white/20">/ {trip.total_seats}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </motion.div>

            {/* Passenger List */}
            <div className="grid grid-cols-1 gap-10">
                <div className="flex items-center gap-4">
                    <div className="w-[3px] h-8 bg-brand-green rounded-full"></div>
                    <h2 className="text-sm font-black text-slate-900 uppercase tracking-[0.3em]">Passagers & Réservations</h2>
                </div>

                <div className="grid grid-cols-1 gap-8">
                    {bookingsLoading ? (
                        <div className="py-20 flex justify-center"><div className="w-10 h-10 border-4 border-slate-200 border-t-brand-green rounded-full animate-spin"></div></div>
                    ) : bookings?.length === 0 ? (
                        <motion.div variants={itemVariants} className="bg-white/70 backdrop-blur-3xl rounded-[3rem] p-24 text-center border border-white shadow-2xl group flex flex-col items-center">
                            <div className="w-32 h-32 bg-slate-50 text-slate-200 rounded-[2.5rem] flex items-center justify-center mb-10 shadow-inner group-hover:rotate-6 transition-transform">
                                <span className="material-symbols-outlined text-6xl">person_search</span>
                            </div>
                            <h3 className="text-2xl font-black text-slate-900 mb-4 tracking-tighter uppercase">Aucune demande reçue</h3>
                            <p className="text-lg text-slate-500 font-medium max-w-sm leading-relaxed mb-0">
                                Partagez votre trajet sur vos réseaux sociaux pour attirer des passagers plus rapidement.
                            </p>
                        </motion.div>
                    ) : (
                        <AnimatePresence>
                            {bookings?.map((booking: any, index: number) => (
                                <motion.div
                                    key={booking.id}
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: index * 0.1 }}
                                    className="bg-white/70 backdrop-blur-3xl rounded-[3rem] p-10 shadow-2xl border border-white hover:shadow-brand-green/5 transition-all duration-500 group relative flex flex-col lg:flex-row lg:items-center gap-10 overflow-hidden"
                                >
                                    {/* Passenger Avatar & Info */}
                                    <div className="flex items-center gap-8 lg:w-1/3">
                                        <div className="w-20 h-20 rounded-[1.5rem] ring-4 ring-slate-50 border-2 border-white shadow-2xl overflow-hidden flex-shrink-0">
                                            <img
                                                src={booking.passenger?.avatarUrl || `https://ui-avatars.com/api/?name=${booking.passenger?.firstName}&background=random`}
                                                alt="Avatar"
                                                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <h4 className="text-xl font-black text-slate-900 tracking-tight">{booking.passenger?.firstName} {booking.passenger?.lastName}</h4>
                                            <div className="flex items-center gap-3">
                                                <span className="flex items-center gap-1 text-[10px] font-black text-amber-500 uppercase tracking-widest bg-amber-50 px-2.5 py-1 rounded-lg">
                                                    <span className="material-symbols-outlined text-sm">star</span>
                                                    4.8
                                                </span>
                                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest bg-slate-50 px-2.5 py-1 rounded-lg">
                                                    12 Trajets
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Booking Details */}
                                    <div className="flex-1 flex flex-wrap gap-10 items-center justify-center lg:justify-start">
                                        <div className="text-center lg:text-left">
                                            <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest mb-1">Nombre de Sièges</p>
                                            <div className="flex items-center gap-2 justify-center lg:justify-start">
                                                <span className="material-symbols-outlined text-brand-green font-black">group</span>
                                                <span className="text-2xl font-black text-slate-900">{booking.seats}</span>
                                            </div>
                                        </div>
                                        <div className="h-10 w-px bg-slate-50 hidden lg:block"></div>
                                        <div className="text-center lg:text-left">
                                            <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest mb-1">Montant à régler</p>
                                            <p className="text-2xl font-black text-slate-900">{(booking.seats * trip.price_per_seat).toLocaleString()} <span className="text-xs text-slate-400 ml-1">DZD</span></p>
                                        </div>
                                        <div className="h-10 w-px bg-slate-50 hidden lg:block"></div>
                                        <div className="text-center lg:text-left">
                                            <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest mb-1">Status Actuel</p>
                                            <span className={cn(
                                                "px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest border block mt-1",
                                                booking.status === 'confirmed' ? "bg-emerald-50 text-emerald-600 border-emerald-100" :
                                                    booking.status === 'rejected' ? "bg-red-50 text-red-500 border-red-100" :
                                                        "bg-amber-50 text-amber-600 border-amber-100"
                                            )}>
                                                {booking.status === 'confirmed' ? 'Confirmé' : booking.status === 'rejected' ? 'Refusé' : 'En Attente'}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Actions */}
                                    <div className="flex items-center gap-4 lg:justify-end">
                                        {booking.status === 'pending' ? (
                                            <>
                                                <button
                                                    onClick={() => updateStatusMutation.mutate({ bookingId: booking.id, status: 'rejected' })}
                                                    className="w-14 h-14 bg-red-50 text-red-500 rounded-2xl flex items-center justify-center hover:bg-red-500 hover:text-white transition-all shadow-xl shadow-red-500/5 active:scale-95"
                                                    title="Refuser"
                                                >
                                                    <span className="material-symbols-outlined font-black">close</span>
                                                </button>
                                                <button
                                                    onClick={() => updateStatusMutation.mutate({ bookingId: booking.id, status: 'confirmed' })}
                                                    className="flex-1 lg:flex-none h-14 px-8 bg-brand-green text-white rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] hover:shadow-2xl hover:shadow-brand-green/30 hover:scale-[1.05] transition-all active:scale-95 flex items-center justify-center gap-3"
                                                >
                                                    <span className="material-symbols-outlined text-lg">check</span>
                                                    Accepter
                                                </button>
                                            </>
                                        ) : (
                                            <button
                                                onClick={() => navigate(`/driver/messages/${booking.passenger?.id}`)}
                                                className="flex-1 lg:flex-none h-14 px-8 bg-slate-950 text-white rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] shadow-2xl hover:bg-brand-green transition-all active:scale-95 flex items-center justify-center gap-3"
                                            >
                                                <span className="material-symbols-outlined text-lg">chat</span>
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
                        <motion.div initial={{ opacity: 0, scale: 0.9, y: 30 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: 30 }} className="relative bg-white rounded-[4rem] w-full max-w-xl shadow-[0_50px_100px_-20px_rgba(0,0,0,0.5)] p-12 overflow-hidden" >
                            <div className="space-y-8 relative z-10">
                                <div className="space-y-4 text-center">
                                    <div className="w-20 h-20 bg-red-50 text-red-500 rounded-[2rem] flex items-center justify-center mx-auto mb-6 border border-red-100 shadow-xl shadow-red-500/5 animate-pulse">
                                        <span className="material-symbols-outlined text-4xl">warning</span>
                                    </div>
                                    <h3 className="text-4xl font-black text-slate-900 tracking-tighter">Annulation Critique</h3>
                                    <p className="text-slate-500 font-medium leading-relaxed">
                                        Cette action est irréversible. L'annulation impactera votre historique de fiabilité de pilote.
                                    </p>
                                </div>

                                <div className="space-y-4">
                                    <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest pl-4">Motif de l'annulation obligatoire</label>
                                    <textarea
                                        value={cancelReason}
                                        onChange={(e) => setCancelReason(e.target.value)}
                                        className="w-full bg-slate-50 border border-slate-100 rounded-[2.5rem] p-8 font-medium text-slate-900 focus:bg-white focus:border-red-500 outline-none transition-all h-32 resize-none placeholder:text-slate-300"
                                        placeholder="Ex: Panne mécanique, imprévu majeur..."
                                    />
                                </div>

                                <div className="flex gap-4 pt-4">
                                    <button onClick={() => setShowCancelModal(false)} className="flex-1 h-18 py-5 rounded-[1.5rem] bg-slate-50 text-slate-500 text-[11px] font-black uppercase tracking-widest hover:bg-slate-100 transition-all">
                                        Fermer
                                    </button>
                                    <button
                                        onClick={handleCancelTrip}
                                        disabled={isCancelling}
                                        className="flex-1 h-18 py-5 rounded-[1.5rem] bg-red-500 text-white text-[11px] font-black uppercase tracking-widest shadow-2xl shadow-red-500/20 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50"
                                    >
                                        {isCancelling ? 'Annulation...' : 'Confirmer l\'annulation'}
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
