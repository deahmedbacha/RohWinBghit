import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { bookingsApi } from '../../services/api';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { toast } from 'react-hot-toast';
import { Card, CardContent } from '../../components/common/Card';
import { StatusBadge } from '../../components/common/Badge';
import EmptyState from '../../components/common/EmptyState';
import { Skeleton } from '../../components/common/Skeleton';
import { cn } from '@/utils/cn';

const MyBookings: React.FC = () => {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState<'upcoming' | 'past' | 'cancelled'>('upcoming');

    const { data: bookingsData, isLoading } = useQuery({
        queryKey: ['my-bookings'],
        queryFn: async () => {
            const response = await bookingsApi.getMyBookings();
            return response.data.data;
        }
    });

    const bookings = bookingsData || [];

    const filteredBookings = bookings.filter((b: any) => {
        if (activeTab === 'upcoming') return b.status === 'confirmed' || b.status === 'pending';
        if (activeTab === 'past') return b.status === 'completed';
        if (activeTab === 'cancelled') return b.status === 'cancelled';
        return true;
    });

    const tabs = [
        { id: 'upcoming', label: 'À venir', count: bookings.filter((b: any) => b.status === 'confirmed' || b.status === 'pending').length },
        { id: 'past', label: 'Passés', count: bookings.filter((b: any) => b.status === 'completed').length },
        { id: 'cancelled', label: 'Annulés', count: bookings.filter((b: any) => b.status === 'cancelled').length }
    ];

    if (isLoading) {
        return (
            <div className="max-w-5xl mx-auto py-8 px-4 space-y-6">
                <Skeleton className="h-12 w-64 rounded-xl" />
                <div className="flex gap-4">
                    <Skeleton className="h-10 w-32 rounded-lg" />
                    <Skeleton className="h-10 w-32 rounded-lg" />
                    <Skeleton className="h-10 w-32 rounded-lg" />
                </div>
                <div className="space-y-4 pt-8">
                    {[1, 2, 3].map(i => (
                        <Skeleton key={i} className="h-48 w-full rounded-3xl" />
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="max-w-5xl mx-auto py-10 px-4 animate-fade-in pb-24">
            {/* Header */}
            <div className="mb-10">
                <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight mb-3">
                    Mes <span className="text-brand-green">Réservations</span>
                </h1>
                <p className="text-slate-500 font-medium">
                    Gérez vos prochains voyages et consultez votre historique de covoiturage.
                </p>
            </div>

            {/* Tabs */}
            <div className="flex p-1.5 bg-slate-100 rounded-2xl w-fit mb-10 overflow-x-auto scrollbar-hide">
                {tabs.map((tab) => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id as any)}
                        className={cn(
                            'px-6 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center gap-2.5 whitespace-nowrap',
                            activeTab === tab.id
                                ? 'bg-white text-brand-green shadow-sm'
                                : 'text-slate-500 hover:text-slate-800'
                        )}
                    >
                        {tab.label}
                        {tab.count > 0 && (
                            <span className={cn(
                                'text-[10px] px-2 py-0.5 rounded-full font-black',
                                activeTab === tab.id ? 'bg-brand-green/10 text-brand-green' : 'bg-slate-200 text-slate-400'
                            )}>
                                {tab.count}
                            </span>
                        )}
                    </button>
                ))}
            </div>

            {/* Content */}
            <div className="space-y-6">
                {filteredBookings.length > 0 ? (
                    filteredBookings.map((booking: any) => (
                        <Card key={booking.id} hover className="overflow-hidden border-slate-100/60 shadow-soft">
                            <CardContent className="p-0">
                                <div className="flex flex-col md:flex-row divide-y md:divide-y-0 md:divide-x divide-slate-100">
                                    {/* Left: Driver info */}
                                    <div className="p-6 md:w-60 shrink-0 bg-slate-50/30 flex flex-col justify-between gap-6">
                                        <div className="flex items-center gap-3">
                                            <img
                                                src={booking.trip?.driver?.avatar_url || `https://ui-avatars.com/api/?name=${booking.trip?.driver?.first_name || 'D'}+${booking.trip?.driver?.last_name || 'D'}&background=random`}
                                                alt="Driver"
                                                className="w-12 h-12 rounded-2xl object-cover ring-2 ring-white shadow-sm"
                                            />
                                            <div>
                                                <p className="text-sm font-bold text-slate-900 leading-tight">
                                                    {booking.trip?.driver?.first_name} {booking.trip?.driver?.last_name?.[0]}.
                                                </p>
                                                <div className="flex items-center gap-1 mt-0.5">
                                                    <span className="material-symbols-outlined text-orange-400 text-[14px] fill-1">star</span>
                                                    <span className="text-[10px] font-bold text-slate-500">4.8</span>
                                                </div>
                                            </div>
                                        </div>

                                        <div>
                                            <StatusBadge status={booking.status === 'confirmed' ? 'active' : booking.status} />
                                            <p className="text-[10px] text-slate-400 font-medium mt-2 uppercase tracking-widest">Réserve le {format(new Date(booking.created_at || Date.now()), 'dd MMM yyyy', { locale: fr })}</p>
                                        </div>
                                    </div>

                                    {/* Center: Trip details */}
                                    <div className="p-6 flex-1 flex flex-col justify-center">
                                        <div className="flex items-start gap-6">
                                            <div className="flex flex-col items-center pt-2">
                                                <div className="w-2.5 h-2.5 rounded-full border-2 border-brand-green bg-white shadow-sm"></div>
                                                <div className="w-px h-12 bg-slate-200"></div>
                                                <div className="w-2.5 h-2.5 rounded-full bg-slate-400 shadow-sm"></div>
                                            </div>
                                            <div className="flex flex-col gap-4">
                                                <div>
                                                    <div className="flex items-center gap-3">
                                                        <span className="text-lg font-bold text-slate-900">{format(new Date(booking.trip?.departure_time || Date.now()), 'HH:mm')}</span>
                                                        <h4 className="text-base font-bold text-slate-700 uppercase tracking-tight">{booking.trip?.from_city}</h4>
                                                    </div>
                                                    <p className="text-xs text-slate-400 font-medium">{format(new Date(booking.trip?.departure_time || Date.now()), 'EEEE dd MMMM', { locale: fr })}</p>
                                                </div>
                                                <div>
                                                    <div className="flex items-center gap-3">
                                                        <span className="text-lg font-bold text-slate-300">--:--</span>
                                                        <h4 className="text-base font-bold text-slate-700 uppercase tracking-tight">{booking.trip?.to_city}</h4>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Right: Price & Actions */}
                                    <div className="p-6 md:w-56 shrink-0 flex flex-col justify-between items-end gap-6 bg-white/50">
                                        <div className="text-right">
                                            <p className="text-2xl font-black text-brand-green leading-tight">{parseFloat(booking.total_price).toLocaleString()} <span className="text-xs font-bold text-slate-400">DZD</span></p>
                                            <div className="flex items-center justify-end gap-1.5 mt-1">
                                                <span className="material-symbols-outlined text-[14px] text-slate-400">group</span>
                                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{booking.num_seats} SIÈGE{booking.num_seats > 1 ? 'S' : ''}</span>
                                            </div>
                                        </div>

                                        <div className="w-full flex gap-2">
                                            <button
                                                onClick={() => navigate(`/passenger/trips/${booking.trip_id}`)}
                                                className="flex-1 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors"
                                            >
                                                Détails
                                            </button>
                                            <button
                                                onClick={() => navigate(`/passenger/messages/${booking.trip?.driver_id}`)}
                                                className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center hover:bg-slate-800 transition-colors shadow-lg shadow-slate-900/10"
                                            >
                                                <span className="material-symbols-outlined text-lg">chat_bubble</span>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    ))
                ) : (
                    <div className="py-20 bg-white/40 backdrop-blur-md rounded-[2.5rem] border border-slate-100 flex flex-col items-center text-center p-12">
                        <EmptyState
                            title="Aucune réservation"
                            description={
                                activeTab === 'upcoming'
                                    ? "Vous n'avez pas encore de voyages prévus. C'est le moment idéal pour commencer une nouvelle aventure !"
                                    : "Votre historique est vide pour le moment."
                            }
                            icon="event_busy"
                        />
                        <button
                            onClick={() => navigate('/passenger/search')}
                            className="mt-10 bg-brand-green text-white px-8 py-4 rounded-2xl font-bold uppercase tracking-widest text-xs shadow-lg shadow-brand-green/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center gap-3"
                        >
                            <span className="material-symbols-outlined text-lg">explore</span>
                            Trouver un trajet
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default MyBookings;
