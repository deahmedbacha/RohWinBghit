import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { bookingsApi } from '../../services/api';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { toast } from 'react-hot-toast';
import ReviewModal from '@components/common/ReviewModal';
import ConfirmModal from '@components/common/ConfirmModal';
import { cn } from '@/utils/cn';

/* ── Status config ─────────────────────────────────────────────── */
const STATUS_CONFIG: Record<string, { label: string; dot: string; bg: string; text: string; border: string }> = {
    confirmed: { label: 'Confirmée', dot: 'bg-emerald-400', bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
    pending: { label: 'En attente', dot: 'bg-amber-400', bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
    active: { label: 'Active', dot: 'bg-blue-400', bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
    completed: { label: 'Terminée', dot: 'bg-slate-400', bg: 'bg-slate-50', text: 'text-slate-600', border: 'border-slate-200' },
    cancelled: { label: 'Annulée', dot: 'bg-red-400', bg: 'bg-red-50', text: 'text-red-600', border: 'border-red-200' },
};

/* ── Booking Card ───────────────────────────────────────────────── */
const BookingCard = ({
    booking,
    onDetails,
    onMessage,
    onReview,
    onCancel,
}: {
    booking: any;
    onDetails: () => void;
    onMessage: () => void;
    onReview: () => void;
    onCancel: () => void;
}) => {
    const st = STATUS_CONFIG[booking.status] ?? STATUS_CONFIG.pending;

    const safeFormat = (dateInput: any, formatStr: string, options?: any) => {
        try {
            const date = new Date(dateInput);
            if (isNaN(date.getTime())) return '—';
            return format(date, formatStr, options);
        } catch (e) {
            return '—';
        }
    };

    const depTime = new Date(booking.trip?.departure_time || Date.now());
    const driverName = `${booking.trip?.driver?.first_name || 'Conducteur'} ${booking.trip?.driver?.last_name?.[0] || ''}.`;
    const driverAvatar = booking.trip?.driver?.avatar_url
        || `https://ui-avatars.com/api/?name=${booking.trip?.driver?.first_name || 'D'}+${booking.trip?.driver?.last_name || 'D'}&background=10b981&color=fff&size=80`;

    const isUpcoming = booking.status === 'confirmed' || booking.status === 'pending';
    const isCompleted = booking.status === 'completed';

    return (
        <div className="group relative bg-white rounded-3xl border border-slate-100 shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 overflow-hidden">

            {/* Top accent bar */}
            <div className={cn(
                'h-1 w-full',
                booking.status === 'confirmed' ? 'bg-gradient-to-r from-emerald-400 to-teal-400' :
                    booking.status === 'pending' ? 'bg-gradient-to-r from-amber-400 to-orange-400' :
                        booking.status === 'completed' ? 'bg-gradient-to-r from-slate-300 to-slate-400' :
                            booking.status === 'cancelled' ? 'bg-gradient-to-r from-red-400 to-rose-400' :
                                'bg-gradient-to-r from-blue-400 to-indigo-400'
            )} />

            <div className="flex flex-col md:flex-row">

                {/* ── LEFT: Driver + Status ── */}
                <div className="md:w-52 shrink-0 p-5 flex flex-col justify-between gap-4 border-b md:border-b-0 md:border-r border-dashed border-slate-200">
                    <div className="flex items-center gap-3">
                        <div className="relative shrink-0">
                            <img src={driverAvatar} alt={driverName}
                                className="w-11 h-11 rounded-2xl object-cover ring-2 ring-white shadow-md" />
                            <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 bg-emerald-400 rounded-full border-2 border-white" />
                        </div>
                        <div>
                            <p className="text-sm font-bold text-slate-900 leading-tight">{driverName}</p>
                            <div className="flex items-center gap-1 mt-0.5">
                                <span className="material-symbols-outlined text-amber-400 text-xs fill-1">star</span>
                                <span className="text-[11px] font-semibold text-slate-500">4.8</span>
                            </div>
                        </div>
                    </div>

                    <div className="space-y-2">
                        {/* Status badge */}
                        <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border', st.bg, st.text, st.border)}>
                            <span className={cn('w-1.5 h-1.5 rounded-full', st.dot)} />
                            {st.label}
                        </span>
                        <p className="text-[10px] text-slate-400 font-medium uppercase tracking-widest">
                            Réservé le {safeFormat(booking.created_at, 'dd MMM yyyy', { locale: fr })}
                        </p>
                    </div>
                </div>

                {/* ── CENTER: Route timeline ── */}
                <div className="flex-1 p-5 flex flex-col justify-center">
                    {/* Date chip */}
                    <div className="inline-flex items-center gap-1.5 mb-4 px-3 py-1 bg-slate-50 rounded-full w-fit border border-slate-100">
                        <span className="material-symbols-outlined text-slate-400 text-sm">calendar_month</span>
                        <span className="text-xs font-semibold text-slate-500 capitalize">
                            {safeFormat(depTime, 'EEEE d MMMM yyyy', { locale: fr })}
                        </span>
                    </div>

                    {/* Route */}
                    <div className="flex items-center gap-3">
                        {/* Departure */}
                        <div className="text-center min-w-[56px]">
                            <p className="text-2xl font-black text-slate-900 leading-none">{safeFormat(depTime, 'HH:mm')}</p>
                            <p className="text-xs font-bold text-slate-500 mt-1 uppercase tracking-tight">{booking.trip?.from_city || '—'}</p>
                        </div>

                        {/* Line */}
                        <div className="flex-1 flex items-center gap-1.5 min-w-0">
                            <div className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                            <div className="flex-1 h-px bg-gradient-to-r from-emerald-300 via-slate-200 to-slate-300 relative">
                                <div className="absolute inset-0 flex items-center justify-center">
                                    <span className="bg-white px-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                        {booking.num_seats} siège{booking.num_seats > 1 ? 's' : ''}
                                    </span>
                                </div>
                            </div>
                            <div className="w-2 h-2 rounded-full bg-slate-300 shrink-0" />
                        </div>

                        {/* Arrival */}
                        <div className="text-center min-w-[56px]">
                            <p className="text-2xl font-black text-slate-300 leading-none">--:--</p>
                            <p className="text-xs font-bold text-slate-500 mt-1 uppercase tracking-tight">{booking.trip?.to_city}</p>
                        </div>
                    </div>
                </div>

                {/* ── RIGHT: Price + Actions ── */}
                <div className="md:w-48 shrink-0 p-5 flex flex-col justify-between items-end gap-4 bg-slate-50/50">
                    {/* Price */}
                    <div className="text-right">
                        <p className="text-3xl font-black text-slate-900 leading-none">
                            {parseFloat(booking.total_price).toLocaleString()}
                        </p>
                        <p className="text-xs font-bold text-slate-400 mt-0.5">DZD</p>
                    </div>

                    {/* Actions */}
                    <div className="w-full space-y-2">
                        <div className="flex gap-2">
                            <button onClick={onDetails}
                                className="flex-1 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-white hover:border-slate-300 hover:shadow-sm transition-all">
                                Détails
                            </button>
                            <button onClick={onMessage}
                                className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center hover:bg-slate-700 transition-colors shadow-md shrink-0">
                                <span className="material-symbols-outlined text-base">chat_bubble</span>
                            </button>
                        </div>

                        {isCompleted && (
                            <button onClick={onReview}
                                className="w-full py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 text-xs font-bold hover:bg-amber-100 transition-colors flex items-center justify-center gap-1.5">
                                <span className="material-symbols-outlined text-sm fill-1">star</span>
                                Laisser un avis
                            </button>
                        )}

                        {isUpcoming && (
                            <button onClick={onCancel}
                                className="w-full py-1.5 rounded-xl text-xs font-semibold text-red-400 hover:text-red-600 hover:bg-red-50 transition-colors">
                                Annuler la réservation
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

/* ── Main Page ──────────────────────────────────────────────────── */
const MyBookings: React.FC = () => {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const [activeTab, setActiveTab] = useState<'upcoming' | 'past' | 'cancelled'>('upcoming');
    const [reviewBooking, setReviewBooking] = useState<any>(null);
    const [cancelBooking, setCancelBooking] = useState<any>(null);

    const { data: bookingsData, isLoading } = useQuery({
        queryKey: ['my-bookings'],
        queryFn: async () => {
            const response = await bookingsApi.getMyBookings();
            return response.data.data;
        }
    });

    const cancelMutation = useMutation({
        mutationFn: (bookingId: string) => bookingsApi.cancel(bookingId, 'Annulé par le passager'),
        onSuccess: () => {
            toast.success('Réservation annulée avec succès');
            queryClient.invalidateQueries({ queryKey: ['my-bookings'] });
            setCancelBooking(null);
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.message || "Erreur lors de l'annulation");
        }
    });

    const bookings = bookingsData || [];

    const filteredBookings = bookings.filter((b: any) => {
        if (activeTab === 'upcoming') return b.status === 'confirmed' || b.status === 'pending';
        if (activeTab === 'past') return b.status === 'completed';
        if (activeTab === 'cancelled') return b.status === 'cancelled';
        return true;
    });

    const counts = {
        upcoming: bookings.filter((b: any) => b.status === 'confirmed' || b.status === 'pending').length,
        past: bookings.filter((b: any) => b.status === 'completed').length,
        cancelled: bookings.filter((b: any) => b.status === 'cancelled').length,
    };

    const tabs = [
        { id: 'upcoming', label: 'À venir', icon: 'flight_takeoff', count: counts.upcoming },
        { id: 'past', label: 'Passés', icon: 'history', count: counts.past },
        { id: 'cancelled', label: 'Annulés', icon: 'cancel', count: counts.cancelled },
    ];

    /* Loading skeleton */
    if (isLoading) return (
        <div className="max-w-4xl mx-auto py-10 px-4 space-y-5">
            <div className="h-10 w-56 bg-slate-100 rounded-2xl animate-pulse" />
            <div className="flex gap-3">
                {[1, 2, 3].map(i => <div key={i} className="h-10 w-28 bg-slate-100 rounded-2xl animate-pulse" />)}
            </div>
            {[1, 2, 3].map(i => <div key={i} className="h-40 bg-slate-100 rounded-3xl animate-pulse" />)}
        </div>
    );

    return (
        <div className="max-w-4xl mx-auto py-10 px-4 pb-24">

            {/* ── Header ── */}
            <div className="mb-8 flex items-start justify-between gap-4 flex-wrap">
                <div>
                    <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
                        Mes <span className="text-brand-green">Réservations</span>
                    </h1>
                    <p className="text-slate-500 text-sm mt-1">
                        {bookings.length} réservation{bookings.length !== 1 ? 's' : ''} au total
                    </p>
                </div>
                <button onClick={() => navigate('/passenger/search')}
                    className="flex items-center gap-2 px-4 py-2.5 bg-brand-green text-white text-sm font-bold rounded-2xl hover:bg-brand-dark transition-colors shadow-md shadow-brand-green/20">
                    <span className="material-symbols-outlined text-base">add</span>
                    Nouveau trajet
                </button>
            </div>

            {/* ── Tabs ── */}
            <div className="flex gap-2 mb-8 overflow-x-auto pb-1 scrollbar-hide">
                {tabs.map(tab => (
                    <button key={tab.id}
                        onClick={() => setActiveTab(tab.id as any)}
                        className={cn(
                            'flex items-center gap-2 px-5 py-2.5 rounded-2xl text-sm font-bold transition-all whitespace-nowrap border',
                            activeTab === tab.id
                                ? 'bg-slate-900 text-white border-slate-900 shadow-lg shadow-slate-900/10'
                                : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300 hover:text-slate-800'
                        )}>
                        <span className="material-symbols-outlined text-base">{tab.icon}</span>
                        {tab.label}
                        {tab.count > 0 && (
                            <span className={cn(
                                'text-[10px] px-1.5 py-0.5 rounded-full font-black min-w-[18px] text-center',
                                activeTab === tab.id ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                            )}>
                                {tab.count}
                            </span>
                        )}
                    </button>
                ))}
            </div>

            {/* ── Content ── */}
            <div className="space-y-4">
                {filteredBookings.length > 0 ? (
                    filteredBookings.map((booking: any) => (
                        <BookingCard
                            key={booking.id}
                            booking={booking}
                            onDetails={() => navigate(`/passenger/trips/${booking.trip_id}`)}
                            onMessage={() => navigate(`/passenger/messages/${booking.trip?.driver_id}`)}
                            onReview={() => setReviewBooking(booking)}
                            onCancel={() => setCancelBooking(booking)}
                        />
                    ))
                ) : (
                    /* Empty state */
                    <div className="py-20 flex flex-col items-center text-center bg-white rounded-3xl border border-slate-100 shadow-sm">
                        <div className="w-20 h-20 rounded-3xl bg-slate-50 flex items-center justify-center mb-5 border border-slate-100">
                            <span className="material-symbols-outlined text-4xl text-slate-300">
                                {activeTab === 'upcoming' ? 'flight_takeoff' : activeTab === 'past' ? 'history' : 'cancel'}
                            </span>
                        </div>
                        <h3 className="text-lg font-bold text-slate-900 mb-2">
                            {activeTab === 'upcoming' ? 'Aucun voyage à venir' :
                                activeTab === 'past' ? 'Aucun voyage passé' : 'Aucune réservation annulée'}
                        </h3>
                        <p className="text-sm text-slate-400 max-w-xs leading-relaxed mb-8">
                            {activeTab === 'upcoming'
                                ? "Vous n'avez pas encore de voyages prévus. Trouvez votre prochain trajet !"
                                : "Votre historique est vide pour le moment."}
                        </p>
                        {activeTab === 'upcoming' && (
                            <button onClick={() => navigate('/passenger/search')}
                                className="flex items-center gap-2 px-6 py-3 bg-brand-green text-white font-bold rounded-2xl hover:bg-brand-dark transition-colors shadow-lg shadow-brand-green/20 text-sm">
                                <span className="material-symbols-outlined text-base">explore</span>
                                Trouver un trajet
                            </button>
                        )}
                    </div>
                )}
            </div>

            {/* Modals */}
            {reviewBooking && (
                <ReviewModal isOpen={!!reviewBooking} onClose={() => setReviewBooking(null)} booking={reviewBooking} />
            )}
            {cancelBooking && (
                <ConfirmModal
                    isOpen={!!cancelBooking}
                    onClose={() => setCancelBooking(null)}
                    onConfirm={() => cancelMutation.mutate(String(cancelBooking.id))}
                    title="Annuler cette réservation ?"
                    message={`Êtes-vous sûr de vouloir annuler votre réservation ${cancelBooking.trip?.from_city} → ${cancelBooking.trip?.to_city} ? Cette action est irréversible.`}
                    confirmLabel="Oui, annuler"
                    isLoading={cancelMutation.isPending}
                    destructive
                />
            )}
        </div>
    );
};

export default MyBookings;
