import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { adminApi } from '../../services/api'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'

const BookingsManagement = () => {
    const [filter, setFilter] = useState<'all' | 'pending' | 'confirmed' | 'cancelled'>('all')

    const { data: bookingsData, isLoading } = useQuery({
        queryKey: ['admin-bookings'],
        queryFn: async () => {
            try {
                const response = await adminApi.getStats()
                return response.data.data?.recentBookings || []
            } catch {
                return []
            }
        },
        refetchInterval: 30000,
    })

    const bookings = bookingsData || []
    const filtered = filter === 'all' ? bookings : bookings.filter((b: any) => b.status === filter)

    const statusColors: Record<string, string> = {
        pending: 'bg-orange-50 text-orange-600 border-orange-100',
        confirmed: 'bg-green-50 text-green-700 border-green-100',
        cancelled: 'bg-red-50 text-red-600 border-red-100',
        completed: 'bg-blue-50 text-blue-600 border-blue-100',
    }

    const statusLabels: Record<string, string> = {
        pending: 'En attente',
        confirmed: 'Confirmée',
        cancelled: 'Annulée',
        completed: 'Terminée',
    }

    return (
        <div className="space-y-10 font-sans text-slate-800">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                    <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Gestion des Réservations</h1>
                    <p className="text-slate-500 text-sm mt-2 font-medium">Suivez les réservations, litiges et annulations</p>
                </div>
                <div className="flex items-center gap-3 bg-white rounded-2xl p-1.5 border border-slate-100 shadow-sm">
                    {['all', 'pending', 'confirmed', 'cancelled'].map((tab) => (
                        <button
                            key={tab}
                            onClick={() => setFilter(tab as any)}
                            className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all ${filter === tab
                                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20'
                                    : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
                                }`}
                        >
                            {tab === 'all' ? 'Toutes' : statusLabels[tab]}
                        </button>
                    ))}
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                {[
                    { label: 'Total', value: bookings.length, icon: 'receipt_long', color: 'blue' },
                    { label: 'En attente', value: bookings.filter((b: any) => b.status === 'pending').length, icon: 'hourglass_top', color: 'orange' },
                    { label: 'Confirmées', value: bookings.filter((b: any) => b.status === 'confirmed').length, icon: 'check_circle', color: 'green' },
                    { label: 'Annulées', value: bookings.filter((b: any) => b.status === 'cancelled').length, icon: 'cancel', color: 'red' },
                ].map((card, i) => (
                    <div key={i} className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
                        <div className="flex items-center justify-between mb-3">
                            <span className={`material-symbols-outlined text-2xl ${card.color === 'blue' ? 'text-blue-600' :
                                    card.color === 'orange' ? 'text-orange-500' :
                                        card.color === 'green' ? 'text-green-600' : 'text-red-500'
                                }`}>{card.icon}</span>
                        </div>
                        <p className="text-3xl font-extrabold text-slate-900">{card.value}</p>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">{card.label}</p>
                    </div>
                ))}
            </div>

            {/* Bookings Table */}
            <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50 text-slate-400 text-[10px] font-bold uppercase tracking-[0.1em]">
                                <th className="px-8 py-5 pl-10">ID</th>
                                <th className="px-8 py-5">Passager</th>
                                <th className="px-8 py-5">Trajet</th>
                                <th className="px-8 py-5 text-center">Places</th>
                                <th className="px-8 py-5 text-center">Prix</th>
                                <th className="px-8 py-5 text-center">Statut</th>
                                <th className="px-8 py-5">Date</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {isLoading ? (
                                <tr>
                                    <td colSpan={7} className="text-center py-20">
                                        <div className="flex flex-col items-center gap-4">
                                            <div className="w-12 h-12 border-4 border-blue-600/20 border-t-blue-600 rounded-full animate-spin"></div>
                                            <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">Chargement...</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : filtered.length > 0 ? filtered.map((booking: any) => (
                                <tr key={booking.id} className="group hover:bg-slate-50/50 transition-colors">
                                    <td className="px-8 py-5 pl-10 text-xs font-mono text-slate-400">#{booking.id}</td>
                                    <td className="px-8 py-5 text-sm font-bold text-slate-900">
                                        {booking.user?.first_name || 'Passager'} {booking.user?.last_name?.charAt(0) || ''}.
                                    </td>
                                    <td className="px-8 py-5 text-sm text-slate-600">
                                        {booking.trip?.from_city || '—'} → {booking.trip?.to_city || '—'}
                                    </td>
                                    <td className="px-8 py-5 text-center text-sm font-bold text-slate-900">{booking.seats_booked || 1}</td>
                                    <td className="px-8 py-5 text-center text-sm font-bold text-slate-900">
                                        {booking.total_price || '—'} <span className="text-[10px] text-slate-400">DZD</span>
                                    </td>
                                    <td className="px-8 py-5 text-center">
                                        <span className={`inline-flex items-center px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider border ${statusColors[booking.status] || statusColors.pending}`}>
                                            {statusLabels[booking.status] || booking.status}
                                        </span>
                                    </td>
                                    <td className="px-8 py-5 text-xs text-slate-500">
                                        {booking.created_at ? format(new Date(booking.created_at), 'dd MMM yyyy', { locale: fr }) : '—'}
                                    </td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan={7} className="text-center py-20">
                                        <div className="flex flex-col items-center gap-4">
                                            <div className="w-16 h-16 bg-slate-50 rounded-[1.5rem] flex items-center justify-center border border-slate-100">
                                                <span className="material-symbols-outlined text-slate-300 text-3xl">event_busy</span>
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
