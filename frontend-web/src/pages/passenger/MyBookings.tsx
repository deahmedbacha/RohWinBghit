import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { bookingsApi, wilayasApi } from '../../services/api';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { toast } from 'react-hot-toast';
import ReviewModal from '@components/common/ReviewModal';
import ConfirmModal from '@components/common/ConfirmModal';
import { cn } from '@/utils/cn';
import DateUtil from '../../utils/dateUtil';
import { resolveMediaUrl } from '../../utils/media';

/* ── Status config ─────────────────────────────────────────────── */
const STATUS_CONFIG: Record<string, { label: string; dot: string; bg: string; text: string; border: string }> = {
    confirmed: { label: 'Confirmée', dot: 'bg-emerald-400', bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
    pending: { label: 'En attente', dot: 'bg-amber-400', bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
    active: { label: 'Active', dot: 'bg-blue-400', bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
    completed: { label: 'Terminée', dot: 'bg-slate-400', bg: 'bg-slate-50 dark:bg-slate-800/50', text: 'text-slate-600 dark:text-slate-300', border: 'border-slate-200 dark:border-slate-700' },
    cancelled: { label: 'Annulée', dot: 'bg-red-400', bg: 'bg-red-50', text: 'text-red-600', border: 'border-red-200' },
};

/* ── Booking Card ───────────────────────────────────────────────── */
const BookingCard = ({
    booking,
    wilayas,
    onDetails,
    onMessage,
    onReview,
    onCancel,
}: {
    booking: any;
    wilayas: any[];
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

    let depTime = new Date();
    const dateStr = booking.trip?.departure?.date;
    const timeStr = booking.trip?.departure?.time;
    if (dateStr && timeStr && typeof dateStr === 'string' && dateStr.length === 10) {
        const parsed = new Date(`${dateStr}T${timeStr}`);
        if (!isNaN(parsed.getTime())) depTime = parsed;
    } else if (timeStr || booking.trip?.departure_time) {
        const parsed = new Date(timeStr || booking.trip?.departure_time);
        if (!isNaN(parsed.getTime())) depTime = parsed;
    }

    const durationMins = booking.trip?.distance?.durationMinutes || booking.trip?.duration_minutes || 0;
    const arrTime = new Date(depTime.getTime() + durationMins * 60000);

    const getWilayaName = (code: string | number | null) => {
        if (!code) return '—';
        return wilayas?.find((w: any) => w.code === parseInt(code.toString()))?.name || code;
    };

    const fromCity = booking.trip?.from?.city || getWilayaName(booking.trip?.from?.wilayaId) || booking.trip?.from_city || '—';
    const toCity = booking.trip?.to?.city || getWilayaName(booking.trip?.to?.wilayaId) || booking.trip?.to_city || '—';

    const driverFirstName = booking.trip?.driver?.firstName || booking.trip?.driver?.first_name;
    const driverLastName = booking.trip?.driver?.lastName || booking.trip?.driver?.last_name;
    
    let driverName = booking.trip?.driver?.fullName || booking.trip?.driver_name;
    if (!driverName) {
        driverName = `${driverFirstName || 'Conducteur'} ${driverLastName?.[0] || ''}.`.trim();
        if (driverName === '.') driverName = 'Conducteur';
    }

    const driverAvatarRaw = booking.trip?.driver?.avatarUrl || booking.trip?.driver?.avatar_url || booking.trip?.driver_avatar;
    const driverAvatar = (driverAvatarRaw && driverAvatarRaw !== 'null') ? resolveMediaUrl(driverAvatarRaw) :
        `https://ui-avatars.com/api/?name=${encodeURIComponent(driverName)}&background=10b981&color=fff&size=80`;

    const isUpcoming = booking.status === 'confirmed' || booking.status === 'pending';
    const isCompleted = booking.status === 'completed';

    const rawPrice = booking.totalPrice || booking.total_price || booking.price || (booking.trip?.price_per_seat * (booking.numSeats || booking.num_seats || 1)) || 0;
    const price = parseFloat(rawPrice?.toString().replace(/[^0-9.]/g, '') || '0');

    return (
        <div className="group relative bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 overflow-hidden">

            {/* Top accent bar */}
            <div className={cn(
                'h-1.5 w-full',
                booking.status === 'confirmed' ? 'bg-gradient-to-r from-emerald-400 to-teal-400' :
                    booking.status === 'pending' ? 'bg-gradient-to-r from-emerald-400 to-teal-400' :
                        booking.status === 'completed' ? 'bg-gradient-to-r from-slate-300 to-slate-400' :
                            booking.status === 'cancelled' ? 'bg-gradient-to-r from-red-400 to-rose-400' :
                                'bg-gradient-to-r from-blue-400 to-indigo-400'
            )} />

            <div className="flex flex-col md:flex-row">

                {/* ── LEFT: Driver + Status ── */}
                <div className="md:w-52 shrink-0 p-5 flex flex-col justify-between gap-4 border-b md:border-b-0 md:border-r border-dashed border-slate-200 dark:border-slate-700">
                    <div className="flex items-center gap-3">
                        <div className="relative shrink-0">
                            <img src={driverAvatar} alt={driverName}
                                className="w-11 h-11 rounded-2xl object-cover ring-2 ring-white dark:ring-slate-900 shadow-md"
                                onError={(e) => {
                                    const target = e.target as HTMLImageElement;
                                    target.onerror = null;
                                    target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(driverName)}&background=10b981&color=fff&size=80`;
                                }}
                            />
                            <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 bg-emerald-400 rounded-full border-2 border-white dark:border-slate-900" />
                        </div>
                        <div>
                            <p className="text-sm font-bold text-slate-900 dark:text-white leading-tight">{driverName}</p>
                            <div className="flex items-center gap-1 mt-0.5">
                                <span className="material-symbols-outlined text-amber-400 text-[14px] fill-1">star</span>
                                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">4.8</span>
                            </div>
                        </div>
                    </div>

                    <div className="space-y-2">
                        {/* Status badge */}
                        <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border', st.bg, st.text, st.border)}>
                            <span className={cn('w-1.5 h-1.5 rounded-full', st.dot)} />
                            {st.label}
                        </span>
                        <p className="text-[10px] text-slate-400 dark:text-slate-500 font-medium uppercase tracking-widest">
                            Réservé le {safeFormat(booking.createdAt || booking.created_at, 'dd MMM yyyy', { locale: fr })}
                        </p>
                    </div>
                </div>

                {/* ── CENTER: Route timeline ── */}
                <div className="flex-1 p-5 flex flex-col justify-center">
                    {/* Date chip */}
                    <div className="inline-flex items-center gap-1.5 mb-5 px-3 py-1 bg-slate-50 dark:bg-slate-800/50 rounded-full w-fit border border-slate-100 dark:border-slate-800">
                        <span className="material-symbols-outlined text-slate-400 dark:text-slate-500 text-sm">calendar_month</span>
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 capitalize">
                            {DateUtil.getTripDateDisplay(depTime)}
                        </span>
                    </div>

                    {/* Route */}
                    <div className="flex items-center gap-4">
                        {/* Departure */}
                        <div className="text-center min-w-[56px]">
                            <p className="text-2xl font-black text-slate-900 dark:text-white leading-none">{DateUtil.formatTime(depTime)}</p>
                            <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-1 uppercase tracking-tight">{fromCity}</p>
                        </div>

                        {/* Line */}
                        <div className="flex-1 flex items-center gap-1.5 min-w-0">
                            <div className="w-2 h-2 rounded-full border-2 border-brand-green bg-white dark:bg-slate-900 shrink-0" />
                            <div className="flex-1 h-0.5 bg-gradient-to-r from-brand-green via-brand-green/50 to-slate-200 dark:to-slate-700 relative">
                                <div className="absolute inset-0 flex items-center justify-center">
                                    <span className="bg-white dark:bg-slate-900 px-3 py-0.5 rounded-full border border-slate-100 dark:border-slate-800 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none flex items-center gap-1 gap-1">
                                        <span className="material-symbols-outlined text-[10px]">directions_car</span>
                                        {durationMins > 0 ? `${Math.floor(durationMins / 60)}h ${durationMins % 60}m` : 'Trajet'}
                                    </span>
                                </div>
                            </div>
                            <div className="w-2 h-2 rounded-full border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 shrink-0" />
                        </div>

                        {/* Arrival */}
                        <div className="text-center min-w-[56px]">
                            <p className="text-2xl font-black text-slate-900 dark:text-white leading-none">{DateUtil.formatTime(arrTime)}</p>
                            <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-1 uppercase tracking-tight">{toCity}</p>
                        </div>
                    </div>
                </div>

                {/* ── RIGHT: Price + Actions ── */}
                <div className="md:w-48 shrink-0 p-5 flex flex-col justify-between items-end gap-4 bg-slate-50/50 dark:bg-slate-900/50">
                    {/* Price */}
                    <div className="text-right">
                        <p className="text-3xl font-black text-brand-green leading-none italic tracking-tight">
                            {price.toLocaleString()}
                        </p>
                        <p className="text-xs font-bold text-slate-400 dark:text-slate-500 mt-0.5">DZD</p>
                    </div>

                    {/* Actions */}
                    <div className="w-full space-y-2">
                        <div className="flex gap-2">
                            <button onClick={onDetails}
                                className="flex-1 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-white dark:bg-slate-800 hover:border-slate-300 dark:border-slate-600 hover:shadow-sm transition-all shadow-sm">
                                Détails
                            </button>
                            <button onClick={onMessage}
                                className="w-9 h-9 rounded-xl bg-slate-900 dark:bg-brand-green/10 text-white dark:text-brand-green border border-transparent dark:border-brand-green/20 flex items-center justify-center hover:bg-slate-700 dark:hover:bg-brand-green/20 transition-colors shadow-sm shrink-0">
                                <span className="material-symbols-outlined text-[18px]">chat_bubble</span>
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

    const { data: wilayas } = useQuery({
        queryKey: ['wilayas'],
        queryFn: async () => {
            const response = await wilayasApi.getAll();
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
            <div className="h-10 w-56 bg-slate-100 dark:bg-slate-800 rounded-2xl animate-pulse" />
            <div className="flex gap-3">
                {[1, 2, 3].map(i => <div key={i} className="h-10 w-28 bg-slate-100 dark:bg-slate-800 rounded-2xl animate-pulse" />)}
            </div>
            {[1, 2, 3].map(i => <div key={i} className="h-40 bg-slate-100 dark:bg-slate-800 rounded-3xl animate-pulse" />)}
        </div>
    );

    return (
        <div className="max-w-4xl mx-auto py-10 px-4 pb-24">

            {/* ── Header ── */}
            <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div>
                    <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight italic">
                        Mes <span className="text-brand-green">Réservations</span>
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 text-sm mt-2 font-medium">
                        {bookings.length} réservation{bookings.length !== 1 ? 's' : ''} au total
                    </p>
                </div>
                <button onClick={() => navigate('/passenger/search')}
                    className="flex items-center justify-center gap-2 px-6 py-3 bg-brand-green text-white text-sm font-bold rounded-xl hover:bg-brand-dark transition-all shadow-lg shadow-brand-green/20 w-full md:w-auto">
                    <span className="material-symbols-outlined text-base">add</span>
                    Nouveau trajet
                </button>
            </div>

            {/* ── Stats strip ── */}
            <div className="grid grid-cols-3 gap-3 mb-8">
                {[
                    { label: 'Total', value: bookings.length, icon: 'confirmation_number', color: 'text-brand-green', bg: 'bg-brand-green/10 dark:bg-brand-green/20' },
                    { label: 'À venir', value: counts.upcoming, icon: 'flight_takeoff', color: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-50 dark:bg-blue-900/20' },
                    { label: 'Annulés', value: counts.cancelled, icon: 'cancel', color: 'text-red-500', bg: 'bg-red-50 dark:bg-red-900/20' },
                ].map(stat => (
                    <div key={stat.label} className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-4 flex flex-col items-start gap-2 shadow-sm">
                        <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center', stat.bg)}>
                            <span className={cn('material-symbols-outlined text-[20px]', stat.color)}>{stat.icon}</span>
                        </div>
                        <p className="text-2xl font-black text-slate-900 dark:text-white leading-none">{stat.value}</p>
                        <p className="text-xs text-slate-400 dark:text-slate-500 font-semibold uppercase tracking-wider">{stat.label}</p>
                    </div>
                ))}
            </div>

            {/* ── Tabs ── */}
            <div className="flex gap-2 mb-8 overflow-x-auto pb-1 scrollbar-hide">
                {tabs.map(tab => (
                    <button key={tab.id}
                        onClick={() => setActiveTab(tab.id as any)}
                        className={cn(
                            'flex items-center gap-2 px-5 py-2.5 rounded-2xl text-sm font-bold transition-all whitespace-nowrap border',
                            activeTab === tab.id
                                ? 'bg-brand-green text-white border-brand-green shadow-lg shadow-brand-green/20'
                                : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-brand-green/30 dark:hover:border-brand-green/30 hover:text-slate-800 dark:hover:text-slate-100'
                        )}>
                        <span className="material-symbols-outlined text-base">{tab.icon}</span>
                        {tab.label}
                        {tab.count > 0 && (
                            <span className={cn(
                                'text-[10px] px-1.5 py-0.5 rounded-full font-black min-w-[18px] text-center',
                                activeTab === tab.id ? 'bg-white/25 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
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
                            wilayas={wilayas || []}
                            onDetails={() => navigate(`/passenger/trips/${booking.tripId || booking.trip_id || booking.trip?.id}`)}
                            onMessage={() => {
                                const driverId = booking.trip?.driverId || booking.trip?.driver_id || booking.trip?.driver?.id;
                                if (driverId) navigate(`/passenger/messages/${driverId}`);
                            }}
                            onReview={() => setReviewBooking(booking)}
                            onCancel={() => setCancelBooking(booking)}
                        />
                    ))
                ) : (
                    /* Empty state */
                    <div className="py-20 flex flex-col items-center text-center bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm">
                        <div className="w-20 h-20 rounded-3xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-center mb-5 border border-slate-100 dark:border-slate-800">
                            <span className="material-symbols-outlined text-4xl text-slate-300 dark:text-slate-600">
                                {activeTab === 'upcoming' ? 'flight_takeoff' : activeTab === 'past' ? 'history' : 'cancel'}
                            </span>
                        </div>
                        <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
                            {activeTab === 'upcoming' ? 'Aucun voyage à venir' :
                                activeTab === 'past' ? 'Aucun voyage passé' : 'Aucune réservation annulée'}
                        </h3>
                        <p className="text-sm text-slate-400 dark:text-slate-500 max-w-xs leading-relaxed mb-8">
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
                    message={`Êtes-vous sûr de vouloir annuler votre réservation ${cancelBooking.trip?.from?.city || cancelBooking.trip?.from_city || '—'} → ${cancelBooking.trip?.to?.city || cancelBooking.trip?.to_city || '—'} ? Cette action est irréversible.`}
                    confirmLabel="Oui, annuler"
                    isLoading={cancelMutation.isPending}
                    destructive
                />
            )}
        </div>
    );
};

export default MyBookings;
