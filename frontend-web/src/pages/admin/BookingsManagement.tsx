import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { adminApi } from '../../services/api'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import { motion, AnimatePresence } from 'framer-motion'

const BookingsManagement = () => {
    const [filter, setFilter] = useState<string>('all')

    const { data: bookingsData, isLoading } = useQuery({
        queryKey: ['admin-bookings', filter],
        queryFn: async () => {
            const response = await adminApi.getBookings({
                status: filter === 'all' ? undefined : filter,
            })
            return response.data.data
        },
        refetchInterval: 30000,
    })

    const bookings = bookingsData?.bookings || []
    const counts = bookingsData?.counts || {}
    const total = bookingsData?.total || 0

    const statusColors: Record<string, string> = {
        pending: 'bg-orange-50 text-orange-600 border-orange-100 dark:bg-orange-900/20 dark:border-orange-800',
        confirmed: 'bg-green-50 text-green-700 border-green-100 dark:bg-green-900/20 dark:border-green-800',
        cancelled: 'bg-red-50 text-red-600 border-red-100 dark:bg-red-900/20 dark:border-red-800',
        completed: 'bg-blue-50 text-blue-600 border-blue-100 dark:bg-blue-900/20 dark:border-blue-800',
    }

    const statusLabels: Record<string, string> = {
        pending: 'En attente',
        confirmed: 'Confirmée',
        cancelled: 'Annulée',
        completed: 'Terminée',
    }

    const tabs = [
        { id: 'all', label: 'Toutes', count: total },
        { id: 'pending', label: 'En attente', count: counts.pending || 0 },
        { id: 'confirmed', label: 'Confirmées', count: counts.confirmed || 0 },
        { id: 'completed', label: 'Terminées', count: counts.completed || 0 },
        { id: 'cancelled', label: 'Annulées', count: counts.cancelled || 0 },
    ]

    const summaryCards = [
        { label: 'Total', value: total, icon: 'receipt_long', color: 'bg-blue-600' },
        { label: 'En attente', value: counts.pending || 0, icon: 'hourglass_top', color: 'bg-orange-500' },
        { label: 'Confirmées', value: counts.confirmed || 0, icon: 'check_circle', color: 'bg-brand-green' },
        { label: 'Annulées', value: counts.cancelled || 0, icon: 'cancel', color: 'bg-red-500' },
    ]

    return (
        <div className="space-y-8 font-sans text-slate-800 dark:text-slate-100">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                    <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                        Gestion des <span className="text-brand-green">Réservations</span>
                    </h1>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-2">Suivez les réservations, litiges et annulations</p>
                </div>
                <div className="flex items-center gap-2 bg-white dark:bg-slate-900 rounded-xl p-1 border border-slate-100 dark:border-slate-800 shadow-sm flex-wrap">
                    {tabs.map((tab) => (
                        <button
                            key={tab.id}
                            onClick={() => setFilter(tab.id)}
                            className={`px-3 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all ${filter === tab.id
                                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20'
                                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800'
                                }`}
                        >
                            {tab.label} <span className="ml-1 opacity-70">{tab.count}</span>
                        </button>
                    ))}
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {summaryCards.map((card, i) => (
                    <div key={i} className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-100 dark:border-slate-800 shadow-sm">
                        <div className="flex items-center justify-between mb-3">
                            <div className={`w-10 h-10 ${card.color} text-white rounded-lg flex items-center justify-center`}>
                                <span className="material-symbols-outlined text-xl">{card.icon}</span>
                            </div>
                        </div>
                        <p className="text-2xl font-extrabold text-slate-900 dark:text-white">{card.value}</p>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">{card.label}</p>
                    </div>
                ))}
            </div>

            {/* Bookings Table */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50 dark:bg-slate-800/50 text-slate-400 text-[10px] font-bold uppercase tracking-[0.1em]">
                                <th className="px-6 py-4 pl-8">Passager</th>
                                <th className="px-6 py-4">Trajet</th>
                                <th className="px-6 py-4">Conducteur</th>
                                <th className="px-6 py-4 text-center">Places</th>
                                <th className="px-6 py-4 text-center">Prix</th>
                                <th className="px-6 py-4 text-center">Statut</th>
                                <th className="px-6 py-4">Date</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                            {isLoading ? (
                                <tr>
                                    <td colSpan={7} className="text-center py-16">
                                        <div className="flex flex-col items-center gap-4">
                                            <div className="w-10 h-10 border-3 border-blue-600/20 border-t-blue-600 rounded-full animate-spin"></div>
                                            <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">Chargement...</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : bookings.length > 0 ? (
                                <AnimatePresence mode="popLayout">
                                    {bookings.map((booking: any) => (
                                        <motion.tr
                                            key={booking.id}
                                            layout
                                            initial={{ opacity: 0 }}
                                            animate={{ opacity: 1 }}
                                            exit={{ opacity: 0 }}
                                            className="group hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors"
                                        >
                                            <td className="px-6 py-4 pl-8">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center font-bold text-slate-600 dark:text-slate-300 text-sm">
                                                        {booking.passenger_first_name?.[0]}{booking.passenger_last_name?.[0]}
                                                    </div>
                                                    <div>
                                                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                                                            {booking.passenger_first_name} {booking.passenger_last_name?.charAt(0)}.
                                                        </p>
                                                        {booking.passenger_phone && (
                                                            <p className="text-[10px] text-slate-400">{booking.passenger_phone}</p>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                                                    <span className="font-bold">{booking.from_city || '—'}</span>
                                                    <span className="material-symbols-outlined text-sm text-brand-green">arrow_forward</span>
                                                    <span className="font-bold">{booking.to_city || '—'}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-sm font-medium text-slate-600 dark:text-slate-400">
                                                {booking.driver_first_name} {booking.driver_last_name?.charAt(0)}.
                                            </td>
                                            <td className="px-6 py-4 text-center text-sm font-bold text-slate-900 dark:text-white">{booking.seats_booked || 1}</td>
                                            <td className="px-6 py-4 text-center text-sm font-bold text-slate-900 dark:text-white">
                                                {booking.total_price || booking.price_per_seat || '—'} <span className="text-[10px] text-slate-400">DZD</span>
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider border ${statusColors[booking.status] || statusColors.pending}`}>
                                                    {statusLabels[booking.status] || booking.status}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-xs text-slate-500">
                                                {booking.created_at ? format(new Date(booking.created_at), 'dd MMM yyyy', { locale: fr }) : '—'}
                                            </td>
                                        </motion.tr>
                                    ))}
                                </AnimatePresence>
                            ) : (
                                <tr>
                                    <td colSpan={7} className="text-center py-16">
                                        <div className="flex flex-col items-center gap-4">
                                            <div className="w-14 h-14 bg-slate-50 dark:bg-slate-800 rounded-xl flex items-center justify-center border border-slate-100 dark:border-slate-700">
                                                <span className="material-symbols-outlined text-slate-300 dark:text-slate-600 text-2xl">event_busy</span>
                                            </div>
                                            <p className="text-slate-500 font-bold text-sm">Aucune réservation trouvée</p>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    )
}

export default BookingsManagement
