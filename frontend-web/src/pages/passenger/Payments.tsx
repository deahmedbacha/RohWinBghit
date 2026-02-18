import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { bookingsApi } from '../../services/api';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Card, CardContent } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { cn } from '@/utils/cn';

const Payments: React.FC = () => {
    const { data: bookingsData, isLoading } = useQuery({
        queryKey: ['my-spending'],
        queryFn: async () => {
            const response = await bookingsApi.getMyBookings();
            return response.data.data;
        }
    });

    const bookings = bookingsData || [];
    const totalSpent = bookings.reduce((acc: number, b: any) => acc + (b.trip?.price || 0), 0);
    const lastTripPrice = bookings[0]?.trip?.price || 0;

    const stats = [
        { label: 'Dépenses totales', value: totalSpent.toLocaleString(), unit: 'DZD', icon: 'payments', color: 'green' },
        { label: 'Dernier trajet', value: lastTripPrice.toLocaleString(), unit: 'DZD', icon: 'history', color: 'blue' },
        { label: 'Réservations', value: bookings.length, icon: 'confirmation_number', color: 'orange' },
    ];

    return (
        <div className="min-h-screen bg-white relative overflow-hidden font-sans text-slate-900 pb-20">
            {/* Background Pattern */}
            <div className="absolute inset-0 z-0 pointer-events-none zellige-pattern opacity-[0.03] h-full w-full"></div>

            <div className="relative z-10 max-w-7xl mx-auto px-6 pt-12">
                {/* Header */}
                <div className="mb-12">
                    <h1 className="text-4xl md:text-5xl font-black text-slate-900 tracking-tight mb-4">
                        Mes <span className="text-brand-green">Dépenses</span>
                    </h1>
                    <p className="text-slate-500 text-lg font-medium max-w-xl leading-relaxed">
                        Suivez vos dépenses de voyage et gérez votre historique de transactions.
                    </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 mb-16">
                    {/* Main Balance Card */}
                    <Card className="lg:col-span-1 overflow-hidden border-none bg-slate-900 shadow-2xl shadow-slate-200 rounded-[2.5rem] relative group min-h-[300px]">
                        <div className="absolute top-0 right-0 p-32 bg-brand-green/20 blur-[100px] rounded-full -translate-y-1/2 translate-x-1/2"></div>
                        <CardContent className="p-10 relative z-10 text-white flex flex-col justify-between h-full">
                            <div>
                                <p className="text-[10px] font-black uppercase tracking-[0.3em] text-white/40 mb-2">Solde Virtuel</p>
                                <h2 className="text-5xl font-black tracking-tight">4,500 <span className="text-lg font-bold text-white/40 ml-1 uppercase">DZD</span></h2>
                            </div>
                            <div className="mt-8">
                                <button className="w-full bg-brand-green text-white py-4 rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-brand-dark transition-all active:scale-95 shadow-lg shadow-brand-green/20 flex items-center justify-center gap-2">
                                    <span className="material-symbols-outlined text-sm font-black">add_card</span>
                                    Recharger
                                </button>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Stats Grid */}
                    <div className="lg:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-6">
                        {stats.map((stat, i) => (
                            <div key={i} className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft hover:shadow-xl hover:-translate-y-1 transition-all group">
                                <div className={cn(
                                    "w-12 h-12 rounded-2xl flex items-center justify-center mb-6 shadow-sm group-hover:scale-110 transition-transform",
                                    stat.color === 'green' ? "bg-green-50 text-brand-green" :
                                        stat.color === 'blue' ? "bg-blue-50 text-blue-500" : "bg-orange-50 text-orange-500"
                                )}>
                                    <span className="material-symbols-outlined text-2xl">{stat.icon}</span>
                                </div>
                                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">{stat.label}</p>
                                <h3 className="text-3xl font-black text-slate-900 tracking-tight">
                                    {stat.value} <span className="text-xs font-bold text-slate-400 ml-1">{stat.unit}</span>
                                </h3>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Transactions List */}
                <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-soft overflow-hidden">
                    <div className="p-8 border-b border-slate-50 flex items-center justify-between">
                        <div>
                            <h2 className="text-2xl font-black text-slate-900 tracking-tight">Dernières transactions</h2>
                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mt-1">Historique complet de vos voyages payés.</p>
                        </div>
                        <button className="px-6 py-2 bg-slate-50 text-slate-500 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-brand-green/10 hover:text-brand-green transition-all">
                            Exporter (CSV)
                        </button>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50/50 text-slate-400 text-[10px] font-black uppercase tracking-[0.1em]">
                                    <th className="px-8 py-6 pl-10">Détails du Trajet</th>
                                    <th className="px-8 py-6">Date</th>
                                    <th className="px-8 py-6 text-right">Montant</th>
                                    <th className="px-8 py-6 text-center">Statut</th>
                                    <th className="px-8 py-6 text-right pr-10">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {isLoading ? (
                                    [1, 2, 3, 4].map(i => (
                                        <tr key={i} className="animate-pulse">
                                            <td colSpan={5} className="px-8 py-8"><div className="h-4 bg-slate-50 rounded-full w-full"></div></td>
                                        </tr>
                                    ))
                                ) : bookings.length > 0 ? (
                                    bookings.map((booking: any) => (
                                        <tr key={booking.id} className="group hover:bg-slate-50 transition-colors">
                                            <td className="px-8 py-6 pl-10">
                                                <div className="flex items-center gap-4">
                                                    <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400 group-hover:text-brand-green group-hover:bg-white group-hover:shadow-sm transition-all border border-slate-100">
                                                        <span className="material-symbols-outlined text-lg">route</span>
                                                    </div>
                                                    <div>
                                                        <p className="text-sm font-bold text-slate-900">
                                                            {booking.trip?.from_city} <span className="text-slate-300 mx-1">→</span> {booking.trip?.to_city}
                                                        </p>
                                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-0.5">TRX-{booking.id.substring(0, 8).toUpperCase()}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-8 py-6">
                                                <p className="text-xs font-bold text-slate-600">
                                                    {booking.created_at ? format(new Date(booking.created_at), 'dd MMM yyyy', { locale: fr }) : '--/--/----'}
                                                </p>
                                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-0.5">
                                                    {booking.created_at ? format(new Date(booking.created_at), 'HH:mm') : '--:--'}
                                                </p>
                                            </td>
                                            <td className="px-8 py-6 text-right">
                                                <p className="text-base font-black text-slate-900 tracking-tight">
                                                    -{booking.trip?.price?.toLocaleString()} <span className="text-[10px] font-bold text-slate-400 uppercase">DZD</span>
                                                </p>
                                            </td>
                                            <td className="px-8 py-6 text-center">
                                                <div className="flex items-center justify-center">
                                                    <Badge variant={booking.status === 'confirmed' ? 'primary' : 'gray'} className={cn(
                                                        "font-black text-[9px] uppercase tracking-widest px-3 py-1",
                                                        booking.status === 'confirmed' ? "bg-green-50 text-brand-green border-green-100" : "bg-orange-50 text-orange-600 border-orange-100"
                                                    )}>
                                                        {booking.status === 'confirmed' ? 'Payé' : 'En attente'}
                                                    </Badge>
                                                </div>
                                            </td>
                                            <td className="px-8 py-6 text-right pr-10">
                                                <button className="w-10 h-10 bg-white border border-slate-100 text-slate-400 hover:text-brand-green hover:border-brand-green rounded-xl transition-all inline-flex items-center justify-center shadow-sm">
                                                    <span className="material-symbols-outlined text-xl">receipt_long</span>
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan={5} className="px-8 py-24 text-center">
                                            <div className="inline-flex flex-col items-center">
                                                <div className="w-20 h-20 bg-slate-50 rounded-[2rem] flex items-center justify-center mb-6 border border-slate-100">
                                                    <span className="material-symbols-outlined text-slate-300 text-4xl">receipt</span>
                                                </div>
                                                <h3 className="text-lg font-black text-slate-900 tracking-tight">Aucune transaction</h3>
                                                <p className="text-slate-400 font-black text-[10px] uppercase tracking-widest mt-2">Votre historique de paiements s'affichera ici.</p>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Payments;
