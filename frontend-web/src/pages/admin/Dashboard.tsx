import { motion } from 'framer-motion'
import { useQuery } from '@tanstack/react-query'
import { adminApi } from '../../services/api'
import { Link } from 'react-router-dom'

const AdminDashboard = () => {
    const { data: stats, isLoading } = useQuery({
        queryKey: ['admin-stats'],
        queryFn: async () => {
            const response = await adminApi.getStats()
            return response.data.data
        },
        refetchInterval: 60000,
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
            title: 'Trajets Actifs',
            value: stats?.summary?.activeTrips || 0,
            icon: 'trending_up',
            color: 'purple',
            description: 'En cours ou planifiés',
            link: '/admin/trips'
        },
        {
            title: 'Chiffre d\'Affaires',
            value: `${(stats?.summary?.revenue || 0).toLocaleString()}`,
            icon: 'payments',
            color: 'brand-orange',
            description: 'Total des trajets terminés',
            link: '#'
        }
    ]

    const container = {
        hidden: { opacity: 0 },
        show: {
            opacity: 1,
            transition: {
                staggerChildren: 0.1
            }
        }
    }

    const item = {
        hidden: { opacity: 0, scale: 0.95, y: 20 },
        show: { opacity: 1, scale: 1, y: 0 }
    }

    // Helper for color classes
    const getColorClasses = (color: string) => {
        switch (color) {
            case 'brand-green': return 'bg-brand-green text-white';
            case 'blue': return 'bg-blue-600 text-white';
            case 'purple': return 'bg-purple-600 text-white';
            case 'brand-orange': return 'bg-brand-orange text-white';
            default: return 'bg-slate-900 text-white';
        }
    }

    const getLightColorClasses = (color: string) => {
        switch (color) {
            case 'brand-green': return 'bg-green-50 text-brand-green border-green-100';
            case 'blue': return 'bg-blue-50 text-blue-600 border-blue-100';
            case 'purple': return 'bg-purple-50 text-purple-600 border-purple-100';
            case 'brand-orange': return 'bg-orange-50 text-brand-orange border-orange-100';
            default: return 'bg-slate-50 text-slate-600 border-slate-100';
        }
    }

    return (
        <div className="space-y-12 font-sans text-slate-800">
            {/* Stats Cards */}
            <motion.div
                variants={container}
                initial="hidden"
                animate="show"
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8"
            >
                {cards.map((card, index) => (
                    <motion.div
                        key={index}
                        variants={item}
                        className="bg-white rounded-[2rem] p-8 border border-slate-100 relative overflow-hidden group hover:shadow-xl hover:-translate-y-1 transition-all duration-300 shadow-[0_8px_30px_rgb(0,0,0,0.04)]"
                    >
                        <div className={`absolute top-0 right-0 p-16 ${card.color === 'brand-green' ? 'bg-brand-green/5' : card.color === 'blue' ? 'bg-blue-50' : card.color === 'purple' ? 'bg-purple-50' : 'bg-orange-50'} blur-3xl rounded-full translate-x-1/2 -translate-y-1/2 group-hover:bg-opacity-100 transition-all`}></div>

                        <div className="flex flex-col h-full relative z-10">
                            <div className="flex items-center justify-between mb-8">
                                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-md transition-all duration-500 border border-white ${getColorClasses(card.color)}`}>
                                    <span className="material-symbols-outlined font-bold text-2xl">{card.icon}</span>
                                </div>
                                <Link to={card.link} className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all hover:bg-slate-100 hover:text-brand-green">
                                    <span className="material-symbols-outlined text-lg">arrow_outward</span>
                                </Link>
                            </div>

                            <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2">{card.title}</p>
                                <div className="flex items-baseline gap-2">
                                    <h3 className="text-4xl font-extrabold text-slate-900 tracking-tight">
                                        {isLoading ? '...' : card.value}
                                    </h3>
                                    {card.title.includes('Chiffre') && <span className="text-xs font-bold text-slate-400 uppercase">DZD</span>}
                                </div>
                                <div className="mt-8 flex items-center justify-between">
                                    <p className="text-[10px] font-bold text-slate-500 flex items-center gap-1.5 bg-slate-50 px-2 py-1 rounded-lg">
                                        <span className="material-symbols-outlined text-sm animate-pulse text-brand-green">activity_zone</span>
                                        {card.description}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                ))}
            </motion.div>

            <div className="grid lg:grid-cols-12 gap-10">
                {/* Visualizer / Chart Area Simulation */}
                <div className="lg:col-span-8 space-y-8">
                    <div className="bg-white rounded-[2.5rem] p-10 border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] relative overflow-hidden h-[400px] flex flex-col group">
                        <div className="flex items-center justify-between mb-10">
                            <div>
                                <h3 className="text-xl font-bold text-slate-900 tracking-tight">Performance Plateforme</h3>
                                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">Fluctuation hebdomadaire des revenus</p>
                            </div>
                            <div className="flex gap-2">
                                <button className="px-5 py-2 bg-brand-green text-white text-[10px] font-bold uppercase rounded-xl shadow-lg shadow-brand-green/20">Semaine</button>
                                <button className="px-5 py-2 hover:bg-slate-50 text-slate-500 text-[10px] font-bold uppercase rounded-xl transition-all">Mois</button>
                            </div>
                        </div>

                        {/* Simulation of a chart */}
                        <div className="flex-1 flex items-end justify-between gap-4 px-4 pb-4">
                            {[45, 60, 40, 80, 55, 90, 75].map((h, i) => (
                                <div key={i} className="flex-1 group/bar relative">
                                    <div
                                        style={{ height: `${h}%` }}
                                        className="bg-slate-50 rounded-2xl w-full group-hover/bar:bg-brand-green/10 transition-all duration-700 relative overflow-hidden"
                                    >
                                        <motion.div
                                            initial={{ height: 0 }}
                                            animate={{ height: '100%' }}
                                            transition={{ duration: 1, delay: i * 0.1 }}
                                            className="absolute bottom-0 left-0 w-full bg-gradient-to-t from-brand-green to-brand-green/40 opacity-0 group-hover/bar:opacity-100 transition-opacity"
                                        ></motion.div>
                                    </div>
                                    <p className="text-center mt-4 text-[9px] font-bold text-slate-400 uppercase tracking-widest group-hover/bar:text-brand-green transition-colors">J {i + 1}</p>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="bg-blue-50/50 rounded-[2.5rem] p-8 border border-blue-100 flex items-center justify-between group shadow-sm">
                        <div className="flex items-center gap-6">
                            <div className="w-16 h-16 bg-blue-600 text-white rounded-[1.5rem] flex items-center justify-center shadow-lg shadow-blue-600/20">
                                <span className="material-symbols-outlined text-3xl">verified_user</span>
                            </div>
                            <div>
                                <p className="text-lg font-bold text-slate-900 tracking-tight">Vérification prioritaire en attente</p>
                                <p className="text-[10px] text-blue-600 font-bold mt-1 uppercase tracking-widest">3 nouveaux conducteurs demandent validation</p>
                            </div>
                        </div>
                        <Link to="/admin/vehicles" className="px-8 py-4 bg-white hover:bg-slate-50 border border-slate-100 rounded-2xl text-[10px] font-bold uppercase tracking-widest text-slate-900 transition-all flex items-center gap-3 shadow-sm hover:shadow-md">
                            Traiter Maintenant
                            <span className="material-symbols-outlined text-lg">arrow_forward</span>
                        </Link>
                    </div>
                </div>

                {/* Secondary Info Area */}
                <div className="lg:col-span-4 space-y-8">
                    <div className="bg-white rounded-[2.5rem] p-8 border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
                        <h4 className="text-lg font-bold text-slate-900 uppercase tracking-wide mb-8 border-b border-slate-50 pb-4">Rôles Actifs</h4>
                        <div className="space-y-6">
                            <div className="flex justify-between items-center group">
                                <div className="flex items-center gap-4">
                                    <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600">
                                        <span className="material-symbols-outlined text-lg">group</span>
                                    </div>
                                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Passagers</span>
                                </div>
                                <span className="text-xl font-extrabold text-slate-900 group-hover:text-blue-600 transition-colors">{stats?.users?.passengers || 0}</span>
                            </div>
                            <div className="flex justify-between items-center group">
                                <div className="flex items-center gap-4">
                                    <div className="w-10 h-10 bg-brand-green/10 rounded-xl flex items-center justify-center text-brand-green">
                                        <span className="material-symbols-outlined text-lg">directions_car</span>
                                    </div>
                                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Conducteurs</span>
                                </div>
                                <span className="text-xl font-extrabold text-slate-900 group-hover:text-brand-green transition-colors">{stats?.users?.drivers || 0}</span>
                            </div>
                            <div className="flex justify-between items-center group">
                                <div className="flex items-center gap-4">
                                    <div className="w-10 h-10 bg-purple-50 rounded-xl flex items-center justify-center text-purple-600">
                                        <span className="material-symbols-outlined text-lg">verified</span>
                                    </div>
                                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Vérifiés</span>
                                </div>
                                <span className="text-xl font-extrabold text-purple-600">{stats?.users?.verified || 0}</span>
                            </div>
                        </div>
                    </div>

                    <div className="bg-slate-900 text-white rounded-[2.5rem] p-8 border border-slate-800 shadow-xl relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-24 bg-brand-green/20 blur-[60px] rounded-full translate-x-1/2 -translate-y-1/2"></div>
                        <h4 className="text-lg font-bold text-white uppercase tracking-wide mb-8 border-b border-white/10 pb-4 relative z-10">Flux Live</h4>
                        <div className="space-y-6 relative z-10">
                            {[
                                { status: 'Terminés', val: stats?.trips?.completed || 0, color: 'text-brand-green' },
                                { status: 'En cours', val: stats?.trips?.inProgress || 0, color: 'text-blue-400' },
                                { status: 'Prévus', val: stats?.trips?.scheduled || 0, color: 'text-slate-400' },
                                { status: 'Annulés', val: stats?.trips?.cancelled || 0, color: 'text-red-500' },
                            ].map((s, idx) => (
                                <div key={idx} className="flex justify-between items-center border-b border-white/5 pb-4 last:border-0 last:pb-0">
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
