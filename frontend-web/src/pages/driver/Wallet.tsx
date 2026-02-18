import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { driverApi } from '../../services/api';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { cn } from '@/utils/cn';

const DriverWallet: React.FC = () => {
    const { data: stats, isLoading: isLoadingStats } = useQuery({
        queryKey: ['driver-stats'],
        queryFn: async () => {
            const response = await driverApi.getStats();
            return response.data.data;
        }
    });

    const { data: transactionsData, isLoading: isLoadingTransactions } = useQuery({
        queryKey: ['driver-transactions'],
        queryFn: async () => {
            const response = await driverApi.getTransactions();
            return response.data.data;
        }
    });

    const transactions = transactionsData || [];
    const balance = stats?.totalNetRevenue || 0;

    return (
        <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-700">
            {/* Header */}
            <div>
                <h1 className="text-4xl font-black text-slate-900 tracking-tight mb-2">Mon Portefeuille</h1>
                <p className="text-slate-500 font-medium">Gérez vos revenus et suivez vos transactions financières.</p>
            </div>

            {/* Summary Grid */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
                {/* Main Balance Card */}
                <div className="md:col-span-12 lg:col-span-5 bg-slate-900 rounded-[3rem] p-10 text-white relative overflow-hidden shadow-2xl shadow-slate-200">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-brand-green/10 blur-[100px] -translate-y-1/2 translate-x-1/2"></div>
                    <div className="relative z-10 flex flex-col h-full justify-between gap-12">
                        <div className="flex justify-between items-start">
                            <div className="w-14 h-14 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/10 group hover:scale-105 transition-transform">
                                <span className="material-symbols-outlined text-brand-green text-3xl font-black">account_balance_wallet</span>
                            </div>
                            <span className="px-4 py-1.5 bg-brand-green/20 text-brand-green rounded-xl text-[10px] font-black uppercase tracking-widest border border-brand-green/20">Solde Retirable</span>
                        </div>

                        <div>
                            <p className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em] mb-4">Solde Actuel Disponible</p>
                            <div className="flex items-baseline gap-4">
                                <h2 className="text-6xl font-black tracking-tighter">
                                    {isLoadingStats ? '...' : balance.toLocaleString()}
                                </h2>
                                <span className="text-xl font-black text-brand-green">DZD</span>
                            </div>
                        </div>

                        <div className="flex gap-4">
                            <button className="flex-1 py-5 bg-brand-green text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-brand-green/20 hover:scale-[1.02] active:scale-95 transition-all">
                                Retirer les fonds
                            </button>
                            <button className="w-16 h-16 flex items-center justify-center bg-white/10 rounded-2xl hover:bg-white/20 transition-all active:scale-95 border border-white/5">
                                <span className="material-symbols-outlined font-black">history</span>
                            </button>
                        </div>
                    </div>
                </div>

                {/* Secondary Stats */}
                <div className="md:col-span-12 lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-8">
                    <div className="bg-white rounded-[3rem] p-10 border border-slate-100 shadow-soft hover:shadow-2xl transition-all duration-500 group relative overflow-hidden">
                        <div className="absolute inset-0 opacity-[0.02] zellige-pattern pointer-events-none group-hover:scale-110 transition-transform duration-1000"></div>
                        <div className="w-14 h-14 rounded-2xl bg-green-50 text-brand-green flex items-center justify-center mb-8 border border-green-100/50 group-hover:scale-110 transition-transform">
                            <span className="material-symbols-outlined font-black text-2xl">trending_up</span>
                        </div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Revenus Totaux</p>
                        <div className="flex items-baseline gap-2">
                            <h3 className="text-4xl font-black text-slate-900 tracking-tight tabular-nums">
                                {isLoadingStats ? '...' : (stats?.totalRevenue || 0).toLocaleString()}
                            </h3>
                            <span className="text-sm font-black text-slate-300">DZD</span>
                        </div>
                        <div className="mt-6 flex items-center gap-2 text-[10px] font-black text-brand-green uppercase bg-green-50 px-3 py-1.5 rounded-xl w-fit">
                            <span className="material-symbols-outlined text-xs font-black">arrow_upward</span>
                            +8.4% ce mois
                        </div>
                    </div>

                    <div className="bg-white rounded-[3rem] p-10 border border-slate-100 shadow-soft hover:shadow-2xl transition-all duration-500 group relative overflow-hidden">
                        <div className="absolute inset-0 opacity-[0.02] zellige-pattern pointer-events-none group-hover:scale-110 transition-transform duration-1000"></div>
                        <div className="w-14 h-14 rounded-2xl bg-slate-50 text-slate-900 flex items-center justify-center mb-8 border border-slate-100 group-hover:scale-110 transition-transform">
                            <span className="material-symbols-outlined font-black text-2xl">route</span>
                        </div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Trajets Payés</p>
                        <div className="flex items-baseline gap-2">
                            <h3 className="text-4xl font-black text-slate-900 tracking-tight tabular-nums">
                                {isLoadingStats ? '...' : (stats?.completedTrips || 0)}
                            </h3>
                            <span className="text-sm font-black text-slate-300">ANNONCES</span>
                        </div>
                        <div className="mt-6 flex items-center gap-2 text-[10px] font-black text-slate-400 uppercase bg-slate-50 px-3 py-1.5 rounded-xl w-fit">
                            Taux de succès 98%
                        </div>
                    </div>
                </div>
            </div>

            {/* Transactions Section */}
            <div className="space-y-8">
                <div className="flex items-center justify-between">
                    <h3 className="text-xl font-black text-slate-900 uppercase tracking-widest text-xs flex items-center gap-3">
                        <div className="w-2 h-2 rounded-full bg-brand-green"></div>
                        Historique des Flux
                    </h3>
                    <select className="bg-white border border-slate-100 rounded-2xl px-6 py-3 text-[10px] font-black uppercase tracking-widest text-slate-500 focus:ring-4 focus:ring-brand-green/10 outline-none appearance-none cursor-pointer">
                        <option>30 derniers jours</option>
                        <option>3 derniers mois</option>
                        <option>Cette année</option>
                    </select>
                </div>

                <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-soft overflow-hidden">
                    <div className="overflow-x-auto">
                        {isLoadingTransactions ? (
                            <div className="py-32 flex flex-col items-center gap-6">
                                <div className="w-12 h-12 border-4 border-brand-green/10 border-t-brand-green rounded-full animate-spin"></div>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Calcul des transactions...</p>
                            </div>
                        ) : transactions.length === 0 ? (
                            <div className="py-32 text-center group">
                                <div className="w-20 h-20 bg-slate-50 rounded-3xl flex items-center justify-center mx-auto mb-6 group-hover:rotate-6 transition-transform">
                                    <span className="material-symbols-outlined text-slate-200 text-4xl">receipt_long</span>
                                </div>
                                <p className="text-sm font-black text-slate-300 uppercase tracking-widest">Aucune activité enregistrée.</p>
                            </div>
                        ) : (
                            <table className="w-full">
                                <thead>
                                    <tr className="bg-slate-50/30 border-b border-slate-50">
                                        <th className="px-8 py-6 text-left text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Transaction</th>
                                        <th className="px-8 py-6 text-left text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Référence</th>
                                        <th className="px-8 py-6 text-left text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Date & Heure</th>
                                        <th className="px-8 py-6 text-right text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Montant</th>
                                        <th className="px-8 py-6 text-center text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Statut</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                    {transactions.map((tx: any) => (
                                        <tr key={tx.id} className="hover:bg-slate-50/50 transition-all duration-300 group">
                                            <td className="px-8 py-8">
                                                <div className="flex items-center gap-6">
                                                    <div className={cn(
                                                        "w-12 h-12 rounded-2xl flex items-center justify-center border transition-all duration-500",
                                                        tx.type === 'income'
                                                            ? "bg-green-50 text-brand-green border-green-100 group-hover:bg-brand-green group-hover:text-white"
                                                            : "bg-red-50 text-red-500 border-red-100 group-hover:bg-red-500 group-hover:text-white"
                                                    )}>
                                                        <span className="material-symbols-outlined text-lg font-black">
                                                            {tx.type === 'income' ? 'south_west' : 'north_east'}
                                                        </span>
                                                    </div>
                                                    <div>
                                                        <p className="text-sm font-black text-slate-900 tracking-tight mb-1">{tx.from_city} → {tx.to_city}</p>
                                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{tx.category}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-8 py-8">
                                                <span className="font-mono text-[11px] font-black text-slate-900 bg-slate-100 px-3 py-1.5 rounded-xl border border-slate-100">
                                                    #{tx.id.split('-')[0].toUpperCase()}
                                                </span>
                                            </td>
                                            <td className="px-8 py-8">
                                                <div className="flex flex-col">
                                                    <span className="text-sm font-black text-slate-900 tabular-nums">
                                                        {format(new Date(tx.date), 'dd MMM yyyy', { locale: fr })}
                                                    </span>
                                                    <span className="text-[10px] font-bold text-slate-400 tabular-nums uppercase">
                                                        {format(new Date(tx.date), 'HH:mm')}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-8 py-8 text-right">
                                                <p className={cn(
                                                    "text-xl font-black tracking-tight tabular-nums",
                                                    tx.type === 'income' ? 'text-brand-green' : 'text-slate-900'
                                                )}>
                                                    {tx.type === 'income' ? '+' : '-'}{parseFloat(tx.amount).toLocaleString()} <span className="text-[10px] opacity-40 ml-1">DZD</span>
                                                </p>
                                            </td>
                                            <td className="px-8 py-8">
                                                <div className="flex justify-center">
                                                    <span className={cn(
                                                        "px-4 py-2 rounded-2xl text-[9px] font-black uppercase tracking-widest border",
                                                        tx.status === 'Complété'
                                                            ? 'bg-green-50 text-brand-green border-green-100'
                                                            : 'bg-blue-50 text-blue-500 border-blue-100'
                                                    )}>
                                                        {tx.status === 'Complété' ? 'SICCÈS' : 'EN COURS'}
                                                    </span>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default DriverWallet;
