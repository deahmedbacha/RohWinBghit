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
        <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
            {/* Header */}
            <div>
                <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight italic">
                    Mon <span className="text-brand-green">Portefeuille</span>
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 font-medium mt-1.5">
                    Gérez vos revenus et suivez vos transactions financières.
                </p>
            </div>

            {/* Summary Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Main Balance Card */}
                <div className="lg:col-span-5 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 dark:from-slate-800 dark:via-slate-800/90 dark:to-slate-900 rounded-3xl p-8 text-white relative overflow-hidden shadow-2xl shadow-slate-900/20 dark:shadow-black/30 border border-slate-700/30 dark:border-slate-700/50">
                    {/* Glow */}
                    <div className="absolute top-0 right-0 w-64 h-64 bg-brand-green/15 blur-[100px] -translate-y-1/2 translate-x-1/2 pointer-events-none" />
                    <div className="absolute bottom-0 left-0 w-40 h-40 bg-brand-green/10 blur-[80px] translate-y-1/2 -translate-x-1/4 pointer-events-none" />

                    <div className="relative z-10 flex flex-col h-full justify-between gap-10">
                        <div className="flex justify-between items-start">
                            <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/10">
                                <span className="material-symbols-outlined text-brand-green text-2xl">account_balance_wallet</span>
                            </div>
                            <span className="px-3 py-1.5 bg-brand-green/20 text-brand-green rounded-xl text-[9px] font-black uppercase tracking-widest border border-brand-green/20">
                                Solde Retirable
                            </span>
                        </div>

                        <div>
                            <p className="text-[10px] font-black text-white/40 uppercase tracking-[0.25em] mb-3">Solde Actuel Disponible</p>
                            <div className="flex items-baseline gap-3">
                                <h2 className="text-5xl font-black tracking-tighter tabular-nums">
                                    {isLoadingStats ? '...' : balance.toLocaleString()}
                                </h2>
                                <span className="text-lg font-black text-brand-green">DZD</span>
                            </div>
                        </div>

                        <div className="flex gap-3">
                            <button className="flex-1 py-4 bg-brand-green text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-brand-green/25 hover:shadow-brand-green/40 hover:scale-[1.02] active:scale-95 transition-all">
                                Retirer les fonds
                            </button>
                            <button className="w-14 h-14 flex items-center justify-center bg-white/10 rounded-2xl hover:bg-white/20 transition-all active:scale-95 border border-white/10">
                                <span className="material-symbols-outlined text-xl">history</span>
                            </button>
                        </div>
                    </div>
                </div>

                {/* Secondary Stats */}
                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {/* Revenue Card */}
                    <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 border border-slate-100 dark:border-slate-800 shadow-sm hover:shadow-xl dark:hover:shadow-black/20 transition-all duration-500 group relative overflow-hidden">
                        <div className="absolute inset-0 opacity-[0.02] dark:opacity-[0.04] zellige-pattern pointer-events-none group-hover:scale-110 transition-transform duration-1000" />
                        <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-brand-green/10 text-brand-green flex items-center justify-center mb-6 border border-emerald-100/50 dark:border-brand-green/20 group-hover:scale-110 transition-transform">
                            <span className="material-symbols-outlined text-2xl">trending_up</span>
                        </div>
                        <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">Revenus Totaux</p>
                        <div className="flex items-baseline gap-2">
                            <h3 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight tabular-nums">
                                {isLoadingStats ? '...' : (stats?.totalRevenue || 0).toLocaleString()}
                            </h3>
                            <span className="text-sm font-black text-slate-300 dark:text-slate-600">DZD</span>
                        </div>
                        <div className="mt-5 flex items-center gap-1.5 text-[10px] font-black text-brand-green uppercase bg-emerald-50 dark:bg-brand-green/10 px-3 py-1.5 rounded-xl w-fit border border-emerald-100/50 dark:border-brand-green/20">
                            <span className="material-symbols-outlined text-xs">arrow_upward</span>
                            +8.4% ce mois
                        </div>
                    </div>

                    {/* Trips Count Card */}
                    <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 border border-slate-100 dark:border-slate-800 shadow-sm hover:shadow-xl dark:hover:shadow-black/20 transition-all duration-500 group relative overflow-hidden">
                        <div className="absolute inset-0 opacity-[0.02] dark:opacity-[0.04] zellige-pattern pointer-events-none group-hover:scale-110 transition-transform duration-1000" />
                        <div className="w-12 h-12 rounded-2xl bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center mb-6 border border-slate-100 dark:border-slate-700 group-hover:scale-110 transition-transform">
                            <span className="material-symbols-outlined text-2xl">route</span>
                        </div>
                        <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">Trajets Payés</p>
                        <div className="flex items-baseline gap-2">
                            <h3 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight tabular-nums">
                                {isLoadingStats ? '...' : (stats?.completedTrips || 0)}
                            </h3>
                            <span className="text-sm font-black text-slate-300 dark:text-slate-600">ANNONCES</span>
                        </div>
                        <div className="mt-5 flex items-center gap-1.5 text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase bg-slate-50 dark:bg-slate-800 px-3 py-1.5 rounded-xl w-fit border border-slate-100 dark:border-slate-700">
                            Taux de succès 98%
                        </div>
                    </div>
                </div>
            </div>

            {/* Transactions Section */}
            <div className="space-y-6">
                <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-widest flex items-center gap-3">
                        <div className="w-2 h-2 rounded-full bg-brand-green animate-pulse" />
                        Historique des Flux
                    </h3>
                    <select className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl px-5 py-2.5 text-[10px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-400 focus:ring-4 focus:ring-brand-green/10 outline-none appearance-none cursor-pointer transition-colors">
                        <option>30 derniers jours</option>
                        <option>3 derniers mois</option>
                        <option>Cette année</option>
                    </select>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                        {isLoadingTransactions ? (
                            <div className="py-28 flex flex-col items-center gap-5">
                                <div className="w-12 h-12 border-4 border-slate-100 dark:border-slate-800 border-t-brand-green rounded-full animate-spin" />
                                <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Calcul des transactions...</p>
                            </div>
                        ) : transactions.length === 0 ? (
                            <div className="py-28 text-center group">
                                <div className="w-20 h-20 bg-slate-50 dark:bg-slate-800/50 rounded-3xl flex items-center justify-center mx-auto mb-6 border border-slate-100 dark:border-slate-800 group-hover:rotate-6 transition-transform">
                                    <span className="material-symbols-outlined text-slate-300 dark:text-slate-600 text-4xl">receipt_long</span>
                                </div>
                                <p className="text-sm font-bold text-slate-400 dark:text-slate-500">Aucune activité enregistrée.</p>
                            </div>
                        ) : (
                            <table className="w-full">
                                <thead>
                                    <tr className="border-b border-slate-100 dark:border-slate-800">
                                        <th className="px-6 py-5 text-left text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.15em]">Transaction</th>
                                        <th className="px-6 py-5 text-left text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.15em]">Référence</th>
                                        <th className="px-6 py-5 text-left text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.15em]">Date & Heure</th>
                                        <th className="px-6 py-5 text-right text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.15em]">Montant</th>
                                        <th className="px-6 py-5 text-center text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.15em]">Statut</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50 dark:divide-slate-800/50">
                                    {transactions.map((tx: any) => (
                                        <tr key={tx.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-all duration-300 group">
                                            <td className="px-6 py-6">
                                                <div className="flex items-center gap-4">
                                                    <div className={cn(
                                                        "w-11 h-11 rounded-2xl flex items-center justify-center border transition-all duration-500",
                                                        tx.type === 'income'
                                                            ? "bg-emerald-50 dark:bg-brand-green/10 text-brand-green border-emerald-100 dark:border-brand-green/20 group-hover:bg-brand-green group-hover:text-white group-hover:border-brand-green"
                                                            : "bg-red-50 dark:bg-red-500/10 text-red-500 border-red-100 dark:border-red-500/20 group-hover:bg-red-500 group-hover:text-white group-hover:border-red-500"
                                                    )}>
                                                        <span className="material-symbols-outlined text-lg">
                                                            {tx.type === 'income' ? 'south_west' : 'north_east'}
                                                        </span>
                                                    </div>
                                                    <div>
                                                        <p className="text-sm font-bold text-slate-900 dark:text-white tracking-tight mb-0.5">{tx.from_city} → {tx.to_city}</p>
                                                        <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">{tx.category}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-6">
                                                <span className="font-mono text-[11px] font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-100 dark:border-slate-700">
                                                    #{tx.id.split('-')[0].toUpperCase()}
                                                </span>
                                            </td>
                                            <td className="px-6 py-6">
                                                <div className="flex flex-col">
                                                    <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                                                        {format(new Date(tx.date), 'dd MMM yyyy', { locale: fr })}
                                                    </span>
                                                    <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 tabular-nums">
                                                        {format(new Date(tx.date), 'HH:mm')}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-6 text-right">
                                                <p className={cn(
                                                    "text-lg font-black tracking-tight tabular-nums",
                                                    tx.type === 'income' ? 'text-brand-green' : 'text-slate-900 dark:text-slate-300'
                                                )}>
                                                    {tx.type === 'income' ? '+' : '-'}{parseFloat(tx.amount).toLocaleString()} <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 ml-0.5">DZD</span>
                                                </p>
                                            </td>
                                            <td className="px-6 py-6">
                                                <div className="flex justify-center">
                                                    <span className={cn(
                                                        "px-3.5 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-widest border",
                                                        tx.status === 'Complété'
                                                            ? 'bg-emerald-50 dark:bg-brand-green/10 text-brand-green border-emerald-100 dark:border-brand-green/20'
                                                            : 'bg-blue-50 dark:bg-blue-500/10 text-blue-500 border-blue-100 dark:border-blue-500/20'
                                                    )}>
                                                        {tx.status === 'Complété' ? 'SUCCÈS' : 'EN COURS'}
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
