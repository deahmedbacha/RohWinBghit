import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { bookingsApi } from '../../services/api';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { cn } from '@/utils/cn';

const History: React.FC = () => {
    const navigate = useNavigate();
    const { data: bookingsData, isLoading } = useQuery({
        queryKey: ['bookings-history'],
        queryFn: async () => {
            const response = await bookingsApi.getMyBookings();
            return response.data.data.filter((b: any) => b.status === 'completed' || b.status === 'cancelled');
        }
    });

    const bookings = bookingsData || [];

    return (
        <div className="min-h-screen bg-white dark:bg-slate-900 relative overflow-hidden font-sans text-slate-900 dark:text-white pb-20 transition-colors duration-200">
            {/* Background Pattern */}
            <div className="absolute inset-0 z-0 pointer-events-none zellige-pattern opacity-[0.03] h-full w-full"></div>

            <div className="relative z-10 max-w-5xl mx-auto px-6 pt-12">
                {/* Header */}
                <div className="mb-12">
                    <h1 className="text-4xl md:text-5xl font-black text-slate-900 dark:text-white tracking-tight mb-4">
                        Historique des <span className="text-brand-green">trajets</span>
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 text-lg font-medium max-w-xl leading-relaxed">
                        Retrouvez ici tous vos trajets terminés ou annulés au sein de la communauté.
                    </p>
                </div>

                {/* List */}
                <div className="space-y-8">
                    {isLoading ? (
                        <div className="space-y-6">
                            {[1, 2, 3].map(i => (
                                <div key={i} className="h-40 bg-slate-50 dark:bg-slate-800/50 animate-pulse rounded-[2.5rem] border border-slate-100 dark:border-slate-800"></div>
                            ))}
                        </div>
                    ) : bookings.length > 0 ? (
                        bookings.map((booking: any) => (
                            <Card key={booking.id} className="overflow-hidden border-slate-100 dark:border-slate-800 shadow-soft hover:shadow-xl transition-all group">
                                <CardContent className="p-0">
                                    <div className="flex flex-col md:flex-row divide-y md:divide-y-0 md:divide-x divide-slate-50 dark:divide-slate-800">
                                        {/* Left: Date & Status */}
                                        <div className="p-8 md:w-1/4 flex flex-col justify-center items-center text-center bg-slate-50/30 dark:bg-slate-900/30 group-hover:bg-brand-green/[0.02] transition-colors">
                                            <Badge variant={booking.status === 'completed' ? 'primary' : 'gray'} className={cn(
                                                "mb-4 uppercase tracking-[0.2em] font-black text-[9px] px-3 py-1",
                                                booking.status === 'completed' ? "bg-brand-green/10 text-brand-green border-brand-green/20" : "bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border-none"
                                            )}>
                                                {booking.status === 'completed' ? 'Terminé' : 'Annulé'}
                                            </Badge>
                                            <p className="text-2xl font-black text-slate-900 dark:text-white leading-none">
                                                {booking.createdAt ? format(new Date(booking.createdAt), 'dd') : '--'}
                                            </p>
                                            <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mt-1">
                                                {booking.createdAt ? format(new Date(booking.createdAt), 'MMM yyyy', { locale: fr }) : '--'}
                                            </p>
                                        </div>

                                        {/* Middle: Route Info */}
                                        <div className="flex-1 p-8">
                                            <div className="flex items-center gap-6 mb-4">
                                                <div className="flex-1">
                                                    <p className="text-[9px] font-black text-slate-300 dark:text-slate-600 uppercase tracking-widest mb-1">Départ</p>
                                                    <h3 className="text-lg font-bold text-slate-900 dark:text-white truncate uppercase tracking-tight">{booking.trip?.from?.city || '---'}</h3>
                                                </div>
                                                <div className="flex items-center justify-center w-10 h-10 rounded-full bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-slate-300 dark:text-slate-600">
                                                    <span className="material-symbols-outlined text-lg font-black">arrow_forward</span>
                                                </div>
                                                <div className="flex-1 text-right">
                                                    <p className="text-[9px] font-black text-slate-300 dark:text-slate-600 uppercase tracking-widest mb-1">Arrivée</p>
                                                    <h3 className="text-lg font-bold text-slate-900 dark:text-white truncate uppercase tracking-tight">{booking.trip?.to?.city || '---'}</h3>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-3 pt-4 border-t border-slate-50 dark:border-slate-800/50">
                                                <img
                                                    src={`https://ui-avatars.com/api/?name=${booking.trip?.driver?.firstName || 'D'}&background=random&bold=true`}
                                                    className="w-8 h-8 rounded-xl object-cover ring-2 ring-white dark:ring-slate-900 shadow-sm"
                                                    alt="Driver"
                                                />
                                                <div>
                                                    <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Conducteur</p>
                                                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                                                        {booking.trip?.driver?.firstName} {booking.trip?.driver?.lastName?.[0]}.
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Right: Price & Details */}
                                        <div className="p-8 md:w-1/4 flex flex-col justify-center items-center md:items-end gap-4 bg-slate-50/10 dark:bg-slate-900/10">
                                            <div className="text-center md:text-right">
                                                <p className="text-[9px] font-black text-slate-300 dark:text-slate-600 uppercase tracking-widest mb-1">Total Payé</p>
                                                <p className="text-2xl font-black text-slate-900 dark:text-white">
                                                    {parseFloat(booking.totalPrice || 0).toLocaleString()} <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500">DZD</span>
                                                </p>
                                            </div>
                                            <button
                                                onClick={() => navigate(`/passenger/trips/${booking.tripId || booking.trip?.id}`)}
                                                className="w-full md:w-auto px-6 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-[9px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest hover:border-brand-green hover:text-brand-green hover:shadow-soft transition-all active:scale-95 flex items-center justify-center gap-2"
                                            >
                                                Détails
                                                <span className="material-symbols-outlined text-sm font-black">chevron_right</span>
                                            </button>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        ))
                    ) : (
                        <div className="py-24 text-center bg-slate-50 dark:bg-slate-800/50 rounded-[3rem] border border-dashed border-slate-200 dark:border-slate-700 flex flex-col items-center p-12">
                            <div className="w-20 h-20 bg-white dark:bg-slate-900 rounded-[2rem] flex items-center justify-center mb-8 text-slate-200 border border-slate-100 dark:border-slate-800 shadow-sm">
                                <span className="material-symbols-outlined text-5xl">history</span>
                            </div>
                            <h3 className="text-2xl font-black text-slate-900 dark:text-white mb-2 tracking-tight">Aucun historique disponible</h3>
                            <p className="text-slate-500 dark:text-slate-400 text-sm font-medium max-w-xs mx-auto leading-relaxed">
                                Vous n'avez pas encore effectué de voyage avec nous. Explorez nos trajets pour commencer votre aventure !
                            </p>
                            <button
                                onClick={() => navigate('/passenger/search')}
                                className="mt-8 px-8 py-3 bg-brand-green text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-brand-dark transition-all shadow-lg shadow-brand-green/20"
                            >
                                Explorer les trajets
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default History;
