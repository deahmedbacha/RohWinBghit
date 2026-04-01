import { useQuery } from '@tanstack/react-query'
import { adminApi } from '../../services/api'
import { motion } from 'framer-motion'

const PaymentsManagement = () => {
    const { data: stats, isLoading } = useQuery({
        queryKey: ['admin-stats'],
        queryFn: async () => {
            const response = await adminApi.getStats()
            return response.data.data
        },
    })

    const { data: bookingsData } = useQuery({
        queryKey: ['admin-bookings-for-payments'],
        queryFn: async () => {
            const response = await adminApi.getBookings({ status: 'confirmed', limit: 20 })
            return response.data.data
        },
    })

    const revenue = stats?.summary?.revenue || 0
    const revenueToday = stats?.summary?.revenueToday || 0
    const totalTrips = stats?.summary?.totalTrips || 0
    const avgPrice = totalTrips > 0 ? Math.round(revenue / totalTrips) : 0
    const recentTransactions = bookingsData?.bookings || []

    const cards = [
        {
            title: "Chiffre d'Affaires",
            value: revenue.toLocaleString(),
            unit: 'DZD',
            icon: 'account_balance',
            color: 'bg-brand-green',
            trend: 'trending_up',
            trendText: 'Basé sur les trajets terminés',
        },
        {
            title: "Aujourd'hui",
            value: revenueToday.toLocaleString(),
            unit: 'DZD',
            icon: 'today',
            color: 'bg-blue-600',
            trend: 'schedule',
            trendText: 'Recettes du jour',
        },
        {
            title: 'Transactions',
            value: totalTrips,
            unit: '',
            icon: 'receipt',
            color: 'bg-purple-600',
            trend: 'receipt_long',
            trendText: 'Total des trajets traités',
        },
        {
            title: 'Prix Moyen',
            value: avgPrice.toLocaleString(),
            unit: 'DZD',
            icon: 'price_check',
            color: 'bg-brand-orange',
            trend: 'analytics',
            trendText: 'Par trajet terminé',
        },
    ]

    const container = {
        hidden: { opacity: 0 },
        show: { opacity: 1, transition: { staggerChildren: 0.1 } }
    }
    const item = {
        hidden: { opacity: 0, y: 20 },
        show: { opacity: 1, y: 0 }
    }

    return (
        <div className="space-y-8 font-sans text-slate-800 dark:text-slate-100">
            {/* Header */}
            <div>
                <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                    Paiements & <span className="text-brand-green">Revenus</span>
                </h1>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-2">Vue d'ensemble financière de la plateforme</p>
            </div>

            {/* Revenue Cards */}
            <motion.div
                variants={container}
                initial="hidden"
                animate="show"
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6"
            >
                {cards.map((card, i) => (
                    <motion.div
                        key={i}
                        variants={item}
                        className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm relative overflow-hidden group hover:shadow-lg hover:-translate-y-0.5 transition-all"
                    >
                        <div className="relative z-10">
                            <div className={`w-12 h-12 ${card.color} text-white rounded-xl flex items-center justify-center shadow-md mb-5`}>
                                <span className="material-symbols-outlined text-xl">{card.icon}</span>
                            </div>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.15em] mb-1">{card.title}</p>
                            <div className="flex items-baseline gap-1.5">
                                <h3 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                                    {isLoading ? '...' : card.value}
                                </h3>
                                {card.unit && <span className="text-xs font-bold text-slate-400">{card.unit}</span>}
                            </div>
                            <p className="text-[10px] text-slate-500 font-bold mt-3 flex items-center gap-1">
                                <span className="material-symbols-outlined text-sm text-brand-green">{card.trend}</span>
                                {card.trendText}
                            </p>
                        </div>
                    </motion.div>
                ))}
            </motion.div>

            {/* Recent Transactions Table */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
                <div className="p-6 border-b border-slate-50 dark:border-slate-800">
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">Transactions Récentes</h3>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">Réservations confirmées</p>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50 dark:bg-slate-800/50 text-slate-400 text-[10px] font-bold uppercase tracking-[0.1em]">
                                <th className="px-6 py-3 pl-8">Passager</th>
                                <th className="px-6 py-3">Trajet</th>
                                <th className="px-6 py-3">Conducteur</th>
                                <th className="px-6 py-3 text-right pr-8">Montant</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                            {recentTransactions.length > 0 ? recentTransactions.map((tx: any) => (
                                <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                                    <td className="px-6 py-4 pl-8 text-sm font-medium text-slate-900 dark:text-white">
                                        {tx.passenger_first_name} {tx.passenger_last_name?.charAt(0)}.
                                    </td>
                                    <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">
                                        {tx.from_city} → {tx.to_city}
                                    </td>
                                    <td className="px-6 py-4 text-sm text-slate-500">
                                        {tx.driver_first_name} {tx.driver_last_name?.charAt(0)}.
                                    </td>
                                    <td className="px-6 py-4 pr-8 text-right text-sm font-bold text-slate-900 dark:text-white">
                                        {tx.total_price || tx.price_per_seat || '—'} <span className="text-[10px] text-slate-400">DZD</span>
                                    </td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan={4} className="text-center py-12">
                                        <span className="material-symbols-outlined text-2xl text-slate-300 dark:text-slate-600">payments</span>
                                        <p className="text-xs text-slate-400 font-bold mt-2">Aucune transaction</p>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Info Banner */}
            <div className="bg-blue-50/50 dark:bg-blue-900/10 rounded-2xl p-6 border border-blue-100 dark:border-blue-900/30 flex items-center gap-5">
                <div className="w-12 h-12 bg-blue-600 text-white rounded-xl flex items-center justify-center shadow-lg shadow-blue-600/20 flex-shrink-0">
                    <span className="material-symbols-outlined text-xl">info</span>
                </div>
                <div>
                    <p className="font-bold text-slate-900 dark:text-white text-sm">Exports et rapports détaillés</p>
                    <p className="text-xs text-slate-500 mt-0.5">Les rapports CSV et les analyses avancées seront disponibles dans une prochaine version.</p>
                </div>
            </div>
        </div>
    )
}

export default PaymentsManagement
