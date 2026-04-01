import { useState } from 'react'
import { motion } from 'framer-motion'
import { useQuery } from '@tanstack/react-query'
import { adminApi } from '../../services/api'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'

const TripsMonitoring = () => {
    const [statusFilter, setStatusFilter] = useState<string>('active')
    const [searchTerm, setSearchTerm] = useState('')

    const { data: trips, isLoading } = useQuery({
        queryKey: ['admin-trips', statusFilter],
        queryFn: async () => {
            const response = await adminApi.getTrips({
                status: statusFilter === 'all' ? undefined : statusFilter
            })
            return response.data.data
        },
        refetchInterval: 30000
    })

    const filtered = (trips || []).filter((t: any) => {
        if (!searchTerm) return true
        const search = searchTerm.toLowerCase()
        return (t.from_city || '').toLowerCase().includes(search) ||
            (t.to_city || '').toLowerCase().includes(search) ||
            (t.driver_name || '').toLowerCase().includes(search)
    })

    const tabs = [
        { id: 'active', label: 'Actifs' },
        { id: 'all', label: 'Tous' },
        { id: 'completed', label: 'Terminés' },
        { id: 'cancelled', label: 'Annulés' },
    ]

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'active': case 'in_progress':
                return 'bg-brand-green/10 text-brand-green border-brand-green/20'
            case 'scheduled':
                return 'bg-blue-50 text-blue-600 border-blue-100 dark:bg-blue-900/20 dark:border-blue-800'
            case 'completed':
                return 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:border-slate-700'
            case 'cancelled':
                return 'bg-red-50 text-red-500 border-red-100 dark:bg-red-900/20 dark:border-red-800'
            default:
                return 'bg-slate-50 text-slate-600 border-slate-200'
        }
    }

    return (
        <div className="space-y-8 font-sans text-slate-800 dark:text-slate-100">
            {/* Header */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div>
                    <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                        Surveillance <span className="text-brand-green">Trajets</span>
                    </h1>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-2">
                        Flux de données en temps réel
                    </p>
                </div>

                <div className="flex items-center gap-4 flex-wrap">
                    <div className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-xl shadow-sm">
                        <span className="material-symbols-outlined text-brand-green animate-pulse text-sm">circle</span>
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Refresh: 30s</span>
                    </div>

                    <div className="relative group">
                        <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[20px]">search</span>
                        <input
                            type="text"
                            placeholder="Ville / Conducteur..."
                            className="pl-10 pr-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:border-brand-green/30 outline-none transition-all w-56 text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>

                    <div className="flex items-center gap-1 bg-white dark:bg-slate-900 rounded-xl p-1 border border-slate-100 dark:border-slate-800 shadow-sm">
                        {tabs.map((tab) => (
                            <button
                                key={tab.id}
                                onClick={() => setStatusFilter(tab.id)}
                                className={`px-3 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all ${statusFilter === tab.id
                                        ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20'
                                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800'
                                    }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {isLoading ? (
                <div className="flex flex-col items-center justify-center py-32 gap-6">
                    <span className="material-symbols-outlined text-4xl text-brand-green animate-spin">progress_activity</span>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest animate-pulse">Synchronisation...</p>
                </div>
            ) : !filtered?.length ? (
                <div className="bg-white dark:bg-slate-900 rounded-2xl p-24 text-center border border-slate-100 dark:border-slate-800 shadow-sm">
                    <div className="w-20 h-20 bg-slate-50 dark:bg-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-8 border border-slate-100 dark:border-slate-700">
                        <span className="material-symbols-outlined text-4xl text-slate-400">map</span>
                    </div>
                    <h3 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">Aucun trajet trouvé</h3>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-3">Essayez de changer les filtres</p>
                </div>
            ) : (
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50 dark:bg-slate-800/50 text-slate-400 text-[10px] font-bold uppercase tracking-[0.1em]">
                                    <th className="px-6 py-4 pl-8">Itinéraire</th>
                                    <th className="px-6 py-4">Conducteur</th>
                                    <th className="px-6 py-4 text-center">Places</th>
                                    <th className="px-6 py-4 text-center">Prix</th>
                                    <th className="px-6 py-4 text-center">Statut</th>
                                    <th className="px-6 py-4">Départ</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                                {filtered.map((trip: any) => (
                                    <motion.tr
                                        key={trip.id}
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        className="group hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors"
                                    >
                                        <td className="px-6 py-4 pl-8">
                                            <div className="flex items-center gap-2">
                                                <span className="material-symbols-outlined text-brand-green text-[18px]">trip_origin</span>
                                                <span className="text-sm font-bold text-slate-900 dark:text-white">{trip.from_city}</span>
                                                <span className="material-symbols-outlined text-slate-300 text-sm">arrow_forward</span>
                                                <span className="text-sm font-bold text-slate-900 dark:text-white">{trip.to_city}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-sm font-medium text-slate-600 dark:text-slate-400">
                                            {trip.driver_name || `${trip.driver_first_name || ''} ${trip.driver_last_name || ''}`}
                                        </td>
                                        <td className="px-6 py-4 text-center text-sm font-bold text-slate-900 dark:text-white">{trip.available_seats}</td>
                                        <td className="px-6 py-4 text-center text-sm font-bold text-slate-900 dark:text-white">
                                            {trip.price_per_seat} <span className="text-[10px] text-slate-400">DZD</span>
                                        </td>
                                        <td className="px-6 py-4 text-center">
                                            <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider border ${getStatusBadge(trip.status)}`}>
                                                {trip.status}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-xs text-slate-500">
                                            {trip.departure_time ? format(new Date(trip.departure_time), 'dd MMM yyyy, HH:mm', { locale: fr }) : '—'}
                                        </td>
                                    </motion.tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    )
}

export default TripsMonitoring
