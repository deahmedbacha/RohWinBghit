import { motion } from 'framer-motion'
import { useQuery } from '@tanstack/react-query'
import { adminApi } from '../../services/api'
import { Link } from 'react-router-dom'
import { formatDistanceToNow } from 'date-fns'
import { fr } from 'date-fns/locale'

const AdminDashboard = () => {
    const { data: stats, isLoading } = useQuery({
        queryKey: ['admin-stats'],
        queryFn: async () => {
            const response = await adminApi.getStats()
            return response.data.data
        },
        refetchInterval: 60000,
    })

    const { data: activity } = useQuery({
        queryKey: ['admin-activity'],
        queryFn: async () => {
            const response = await adminApi.getActivity()
            return response.data.data
        },
        refetchInterval: 30000,
    })

    const cards = [
        {
            title: 'Utilisateurs Totaux',
            value: stats?.summary?.totalUsers || 0,
            icon: 'group',
            color: 'blue',
            description: `${stats?.users?.new30d || 0} nouveaux ce mois`,
            link: '/admin/users'
        },
        {
            title: 'Trajets Publiés',
            value: stats?.summary?.totalTrips || 0,
            icon: 'directions_car',
            color: 'brand-green',
            description: `${stats?.trips?.today || 0} aujourd'hui`,
            link: '/admin/trips'
        },
        {
            title: 'Réservations',
            value: stats?.summary?.totalBookings || 0,
            icon: 'confirmation_number',
            color: 'purple',
            description: `${stats?.summary?.activeTrips || 0} trajets actifs`,
            link: '/admin/bookings'
        },
        {
            title: "Chiffre d'Affaires",
            value: `${(stats?.summary?.revenue || 0).toLocaleString()}`,
            icon: 'payments',
            color: 'brand-orange',
            description: `${(stats?.summary?.revenueToday || 0).toLocaleString()} DZD aujourd'hui`,
            link: '/admin/payments'
        }
    ]

    const container = {
        hidden: { opacity: 0 },
        show: {
            opacity: 1,
            transition: { staggerChildren: 0.1 }
        }
    }

    const item = {
        hidden: { opacity: 0, scale: 0.95, y: 20 },
        show: { opacity: 1, scale: 1, y: 0 }
    }

    const getColorClasses = (color: string) => {
        switch (color) {
            case 'brand-green': return 'bg-brand-green text-white';
            case 'blue': return 'bg-blue-600 text-white';
            case 'purple': return 'bg-purple-600 text-white';
            case 'brand-orange': return 'bg-brand-orange text-white';
            default: return 'bg-slate-900 text-white';
        }
    }

    const getActivityColor = (color: string) => {
        switch (color) {
            case 'blue': return 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400';
            case 'green': return 'bg-green-50 text-brand-green dark:bg-green-900/30 dark:text-green-400';
            case 'purple': return 'bg-purple-50 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400';
            case 'orange': return 'bg-orange-50 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400';
            default: return 'bg-slate-50 text-slate-600 dark:bg-slate-800 dark:text-slate-400';
        }
    }

    return (
        <div className="space-y-10 font-sans text-slate-800 dark:text-slate-100">
            {/* Stats Cards */}
            <motion.div
                variants={container}
                initial="hidden"
                animate="show"
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6"
            >
                {cards.map((card, index) => (
                    <motion.div
                        key={index}
                        variants={item}
                        className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-100 dark:border-slate-800 relative overflow-hidden group hover:shadow-xl hover:-translate-y-1 transition-all duration-300 shadow-sm"
                    >
                        <div className="flex flex-col h-full relative z-10">
                            <div className="flex items-center justify-between mb-6">
                                <div className={`w-12 h-12 rounded-xl flex items-center justify-center shadow-md ${getColorClasses(card.color)}`}>
                                    <span className="material-symbols-outlined text-xl">{card.icon}</span>
                                </div>
                                <Link to={card.link} className="w-9 h-9 bg-slate-50 dark:bg-slate-800 rounded-lg flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all hover:bg-slate-100 dark:hover:bg-slate-700">
                                    <span className="material-symbols-outlined text-sm text-slate-400">arrow_outward</span>
                                </Link>
                            </div>

                            <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.15em] mb-1">{card.title}</p>
                                <div className="flex items-baseline gap-2">
                                    <h3 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                                        {isLoading ? '...' : card.value}
                                    </h3>
                                    {card.title.includes('Chiffre') && <span className="text-xs font-bold text-slate-400">DZD</span>}
                                </div>
                                <p className="text-[10px] font-bold text-slate-500 flex items-center gap-1.5 mt-4">
                                    <span className="material-symbols-outlined text-sm text-brand-green">activity_zone</span>
                                    {card.description}
                                </p>
                            </div>
                        </div>
                    </motion.div>
                ))}
            </motion.div>

            {/* Quick Action Alerts */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {(stats?.summary?.pendingDocuments || 0) > 0 && (
                    <Link to="/admin/documents" className="bg-orange-50/70 dark:bg-orange-900/20 rounded-2xl p-6 border border-orange-100 dark:border-orange-900/30 flex items-center gap-5 group hover:shadow-md transition-all">
                        <div className="w-14 h-14 bg-orange-500 text-white rounded-xl flex items-center justify-center shadow-lg shadow-orange-500/20 flex-shrink-0">
                            <span className="material-symbols-outlined text-2xl">description</span>
                        </div>
                        <div className="flex-1">
                            <p className="font-bold text-slate-900 dark:text-white">{stats.summary.pendingDocuments} document(s) en attente de vérification</p>
                            <p className="text-[10px] text-orange-600 font-bold mt-1 uppercase tracking-widest">Action requise — Examiner maintenant</p>
                        </div>
                        <span className="material-symbols-outlined text-orange-400 group-hover:translate-x-1 transition-transform">arrow_forward</span>
                    </Link>
                )}
                {(stats?.summary?.pendingVehicles || 0) > 0 && (
                    <Link to="/admin/vehicles" className="bg-blue-50/70 dark:bg-blue-900/20 rounded-2xl p-6 border border-blue-100 dark:border-blue-900/30 flex items-center gap-5 group hover:shadow-md transition-all">
                        <div className="w-14 h-14 bg-blue-600 text-white rounded-xl flex items-center justify-center shadow-lg shadow-blue-600/20 flex-shrink-0">
                            <span className="material-symbols-outlined text-2xl">directions_car</span>
                        </div>
                        <div className="flex-1">
                            <p className="font-bold text-slate-900 dark:text-white">{stats.summary.pendingVehicles} véhicule(s) en attente de validation</p>
                            <p className="text-[10px] text-blue-600 font-bold mt-1 uppercase tracking-widest">Vérification prioritaire</p>
                        </div>
                        <span className="material-symbols-outlined text-blue-400 group-hover:translate-x-1 transition-transform">arrow_forward</span>
                    </Link>
                )}
            </div>

            <div className="grid lg:grid-cols-12 gap-8">
                {/* Activity Feed */}
                <div className="lg:col-span-7">
                    <div className="bg-white dark:bg-slate-900 rounded-2xl p-8 border border-slate-100 dark:border-slate-800 shadow-sm">
                        <div className="flex items-center justify-between mb-8">
                            <div>
                                <h3 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">Activité Récente</h3>
                                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">Flux en temps réel</p>
                            </div>
                            <div className="flex items-center gap-2 px-3 py-1.5 bg-brand-green/10 rounded-lg">
                                <span className="material-symbols-outlined text-brand-green text-sm animate-pulse">circle</span>
                                <span className="text-[10px] font-bold text-brand-green uppercase tracking-widest">Live</span>
                            </div>
                        </div>

                        <div className="space-y-1">
                            {activity?.length ? activity.map((item: any, idx: number) => (
                                <motion.div
                                    key={idx}
                                    initial={{ opacity: 0, x: -10 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: idx * 0.05 }}
                                    className="flex items-center gap-4 p-3 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors group"
                                >
                                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${getActivityColor(item.color)}`}>
                                        <span className="material-symbols-outlined text-[18px]">{item.icon}</span>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm text-slate-700 dark:text-slate-300 font-medium truncate">{item.message}</p>
                                    </div>
                                    <span className="text-[10px] text-slate-400 font-bold whitespace-nowrap flex-shrink-0">
                                        {item.time ? formatDistanceToNow(new Date(item.time), { addSuffix: true, locale: fr }) : ''}
                                    </span>
                                </motion.div>
                            )) : (
                                <div className="py-12 text-center">
                                    <span className="material-symbols-outlined text-3xl text-slate-300 dark:text-slate-600">inbox</span>
                                    <p className="text-xs text-slate-400 font-bold mt-3 uppercase tracking-widest">Aucune activité récente</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Side Panel */}
                <div className="lg:col-span-5 space-y-6">
                    {/* Roles Breakdown */}
                    <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-100 dark:border-slate-800 shadow-sm">
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wide mb-6 border-b border-slate-50 dark:border-slate-800 pb-4">Répartition</h4>
                        <div className="space-y-5">
                            {[
                                { label: 'Passagers', val: stats?.users?.passengers || 0, icon: 'group', color: 'text-blue-600 bg-blue-50 dark:bg-blue-900/30' },
                                { label: 'Conducteurs', val: stats?.users?.drivers || 0, icon: 'directions_car', color: 'text-brand-green bg-green-50 dark:bg-green-900/30' },
                                { label: 'Vérifiés', val: stats?.users?.verified || 0, icon: 'verified', color: 'text-purple-600 bg-purple-50 dark:bg-purple-900/30' },
                            ].map((r, i) => (
                                <div key={i} className="flex justify-between items-center group">
                                    <div className="flex items-center gap-3">
                                        <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${r.color}`}>
                                            <span className="material-symbols-outlined text-lg">{r.icon}</span>
                                        </div>
                                        <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">{r.label}</span>
                                    </div>
                                    <span className="text-xl font-extrabold text-slate-900 dark:text-white">{r.val}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Live Trip Status */}
                    <div className="bg-slate-900 dark:bg-slate-800 text-white rounded-2xl p-6 border border-slate-800 dark:border-slate-700 shadow-xl relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-20 bg-brand-green/20 blur-[60px] rounded-full translate-x-1/2 -translate-y-1/2"></div>
                        <h4 className="text-sm font-bold text-white uppercase tracking-wide mb-6 border-b border-white/10 pb-4 relative z-10">Flux Trajets</h4>
                        <div className="space-y-4 relative z-10">
                            {[
                                { status: 'Terminés', val: stats?.trips?.completed || 0, color: 'text-brand-green' },
                                { status: 'En cours', val: stats?.trips?.inProgress || 0, color: 'text-blue-400' },
                                { status: 'Prévus', val: stats?.trips?.scheduled || 0, color: 'text-slate-400' },
                                { status: 'Annulés', val: stats?.trips?.cancelled || 0, color: 'text-red-500' },
                            ].map((s, idx) => (
                                <div key={idx} className="flex justify-between items-center border-b border-white/5 pb-3 last:border-0 last:pb-0">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{s.status}</span>
                                    <span className={`text-lg font-extrabold ${s.color}`}>{s.val}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default AdminDashboard
