import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '../../services/api';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';

const TransportManagement = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'schedules' | 'bookings'>('schedules');
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');

  // Stats
  const { data: stats } = useQuery({
    queryKey: ['admin-transport-stats'],
    queryFn: async () => {
      const res = await adminApi.getTransportStats();
      return res.data?.data || {};
    },
    refetchInterval: 30000,
  });

  // Schedules
  const { data: schedulesData, isLoading: schedulesLoading } = useQuery({
    queryKey: ['admin-transport-schedules', typeFilter],
    queryFn: async () => {
      const res = await adminApi.getTransportSchedules({ type: typeFilter || undefined, limit: 100 });
      return res.data?.data || { schedules: [] };
    },
    enabled: activeTab === 'schedules',
  });

  // Bookings
  const { data: bookingsData, isLoading: bookingsLoading } = useQuery({
    queryKey: ['admin-transport-bookings', statusFilter, typeFilter],
    queryFn: async () => {
      const res = await adminApi.getTransportBookings({ status: statusFilter || undefined, type: typeFilter || undefined, limit: 100 });
      return res.data?.data || { bookings: [] };
    },
    enabled: activeTab === 'bookings',
  });

  // Toggle schedule availability
  const toggleMutation = useMutation({
    mutationFn: (id: string) => adminApi.toggleTransportSchedule(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-transport-schedules'] });
      queryClient.invalidateQueries({ queryKey: ['admin-transport-stats'] });
      toast.success('Statut mis à jour');
    },
    onError: () => toast.error('Erreur lors de la mise à jour'),
  });

  // Trigger scraping
  const scrapeMutation = useMutation({
    mutationFn: () => adminApi.triggerTransportScrape(),
    onSuccess: (res) => {
      toast.success(res.data?.data?.message || 'Scraping lancé');
    },
    onError: () => toast.error('Erreur lors du lancement'),
  });

  const schedules = schedulesData?.schedules || [];
  const bookings = bookingsData?.bookings || [];

  const summaryCards = [
    { label: 'Bus Aujourd\'hui', value: stats?.busBookingsToday || 0, icon: 'directions_bus', color: 'bg-orange-500' },
    { label: 'Train Aujourd\'hui', value: stats?.trainBookingsToday || 0, icon: 'train', color: 'bg-blue-600' },
    { label: 'Horaires actifs', value: stats?.activeSchedules || 0, icon: 'event_available', color: 'bg-brand-green' },
    { label: 'Total Réservations', value: stats?.totalBookings || 0, icon: 'confirmation_number', color: 'bg-purple-600' },
    { label: 'Commission totale', value: `${(stats?.totalCommission || 0).toLocaleString()} DA`, icon: 'account_balance', color: 'bg-emerald-600' },
    { label: 'Commission Aujourd\'hui', value: `${(stats?.todayCommission || 0).toLocaleString()} DA`, icon: 'trending_up', color: 'bg-teal-600' },
  ];

  const statusColors: Record<string, string> = {
    confirmed: 'bg-green-50 text-green-700 border-green-100 dark:bg-green-900/20 dark:border-green-800',
    cancelled: 'bg-red-50 text-red-600 border-red-100 dark:bg-red-900/20 dark:border-red-800',
    pending: 'bg-orange-50 text-orange-600 border-orange-100 dark:bg-orange-900/20 dark:border-orange-800',
  };

  const statusLabels: Record<string, string> = {
    confirmed: 'Confirmée',
    cancelled: 'Annulée',
    pending: 'En attente',
  };

  return (
    <div className="space-y-8 font-sans text-slate-800 dark:text-slate-100">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Transport <span className="text-brand-green">Bus & Train</span>
          </h1>
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-2">Gestion des horaires, réservations et commissions</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => scrapeMutation.mutate()} disabled={scrapeMutation.isPending}
            className="flex items-center gap-2 bg-blue-600 text-white px-5 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-blue-700 transition-all shadow-lg shadow-blue-600/20 disabled:opacity-50">
            <span className={`material-symbols-outlined text-lg ${scrapeMutation.isPending ? 'animate-spin' : ''}`}>{scrapeMutation.isPending ? 'progress_activity' : 'cloud_sync'}</span>
            {scrapeMutation.isPending ? 'En cours...' : 'Lancer le scraping'}
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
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

      {/* Tabs + Type filter */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2 bg-white dark:bg-slate-900 rounded-xl p-1 border border-slate-100 dark:border-slate-800 shadow-sm">
          {[
            { id: 'schedules' as const, label: 'Horaires', icon: 'schedule' },
            { id: 'bookings' as const, label: 'Réservations', icon: 'confirmation_number' },
          ].map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all flex items-center gap-2 ${activeTab === tab.id ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800'}`}>
              <span className="material-symbols-outlined text-base">{tab.icon}</span>{tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-300 px-3 py-2 focus:ring-brand-green">
            <option value="">Tous les types</option>
            <option value="bus">Bus</option>
            <option value="train">Train</option>
          </select>
          {activeTab === 'bookings' && (
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-300 px-3 py-2 focus:ring-brand-green">
              <option value="">Tous les statuts</option>
              <option value="confirmed">Confirmées</option>
              <option value="cancelled">Annulées</option>
              <option value="pending">En attente</option>
            </select>
          )}
        </div>
      </div>

      {/* Content */}
      {activeTab === 'schedules' ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/50 text-slate-400 text-[10px] font-bold uppercase tracking-[0.1em]">
                  <th className="px-6 py-4 pl-8">Type</th>
                  <th className="px-6 py-4">Trajet</th>
                  <th className="px-6 py-4">Compagnie</th>
                  <th className="px-6 py-4">Départ</th>
                  <th className="px-6 py-4 text-center">Places</th>
                  <th className="px-6 py-4 text-center">Prix</th>
                  <th className="px-6 py-4 text-center">Statut</th>
                  <th className="px-6 py-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                {schedulesLoading ? (
                  <tr>
                    <td colSpan={8} className="text-center py-16">
                      <div className="flex flex-col items-center gap-4">
                        <div className="w-10 h-10 border-3 border-blue-600/20 border-t-blue-600 rounded-full animate-spin"></div>
                        <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">Chargement...</p>
                      </div>
                    </td>
                  </tr>
                ) : schedules.length > 0 ? (
                  <AnimatePresence mode="popLayout">
                    {schedules.map((s: any) => (
                      <motion.tr key={s.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        className="group hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                        <td className="px-6 py-4 pl-8">
                          <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase ${s.type === 'train' ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600' : 'bg-orange-50 dark:bg-orange-900/20 text-orange-600'}`}>
                            <span className="material-symbols-outlined text-sm">{s.type === 'train' ? 'train' : 'directions_bus'}</span>
                            {s.type}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                            <span className="font-bold">{s.from_city}</span>
                            <span className="material-symbols-outlined text-sm text-brand-green">arrow_forward</span>
                            <span className="font-bold">{s.to_city}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm font-medium text-slate-600 dark:text-slate-400">{s.company_name || '—'}</td>
                        <td className="px-6 py-4 text-sm">
                          <span className="font-bold text-slate-900 dark:text-white">{s.departure_time ? format(new Date(s.departure_time), 'dd MMM HH:mm', { locale: fr }) : '—'}</span>
                        </td>
                        <td className="px-6 py-4 text-center text-sm font-bold text-slate-900 dark:text-white">{s.seats_available ?? '∞'}</td>
                        <td className="px-6 py-4 text-center text-sm font-bold text-slate-900 dark:text-white">{s.price || '—'} <span className="text-[10px] text-slate-400">DA</span></td>
                        <td className="px-6 py-4 text-center">
                          <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider border ${s.is_available ? 'bg-green-50 text-green-700 border-green-100 dark:bg-green-900/20 dark:border-green-800' : 'bg-red-50 text-red-600 border-red-100 dark:bg-red-900/20 dark:border-red-800'}`}>
                            {s.is_available ? 'Actif' : 'Désactivé'}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <button onClick={() => toggleMutation.mutate(s.id)}
                            className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all ${s.is_available ? 'bg-red-50 text-red-600 hover:bg-red-100 dark:bg-red-900/20 dark:hover:bg-red-900/30' : 'bg-green-50 text-green-600 hover:bg-green-100 dark:bg-green-900/20 dark:hover:bg-green-900/30'}`}>
                            {s.is_available ? 'Désactiver' : 'Activer'}
                          </button>
                        </td>
                      </motion.tr>
                    ))}
                  </AnimatePresence>
                ) : (
                  <tr>
                    <td colSpan={8} className="text-center py-16">
                      <div className="flex flex-col items-center gap-4">
                        <div className="w-14 h-14 bg-slate-50 dark:bg-slate-800 rounded-xl flex items-center justify-center border border-slate-100 dark:border-slate-700">
                          <span className="material-symbols-outlined text-slate-300 dark:text-slate-600 text-2xl">schedule</span>
                        </div>
                        <p className="text-slate-500 font-bold text-sm">Aucun horaire trouvé</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Bookings Table */
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/50 text-slate-400 text-[10px] font-bold uppercase tracking-[0.1em]">
                  <th className="px-6 py-4 pl-8">Référence</th>
                  <th className="px-6 py-4">Passager</th>
                  <th className="px-6 py-4">Type</th>
                  <th className="px-6 py-4">Trajet</th>
                  <th className="px-6 py-4 text-center">Places</th>
                  <th className="px-6 py-4 text-center">Prix</th>
                  <th className="px-6 py-4 text-center">Statut</th>
                  <th className="px-6 py-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                {bookingsLoading ? (
                  <tr>
                    <td colSpan={8} className="text-center py-16">
                      <div className="flex flex-col items-center gap-4">
                        <div className="w-10 h-10 border-3 border-blue-600/20 border-t-blue-600 rounded-full animate-spin"></div>
                        <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">Chargement...</p>
                      </div>
                    </td>
                  </tr>
                ) : bookings.length > 0 ? (
                  <AnimatePresence mode="popLayout">
                    {bookings.map((b: any) => (
                      <motion.tr key={b.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        className="group hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                        <td className="px-6 py-4 pl-8">
                          <span className="font-mono text-sm font-bold text-slate-900 dark:text-white">{b.booking_reference}</span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center font-bold text-slate-600 dark:text-slate-300 text-sm">
                              {b.user_first_name?.[0]}{b.user_last_name?.[0]}
                            </div>
                            <div>
                              <p className="text-sm font-bold text-slate-900 dark:text-white">{b.user_first_name} {b.user_last_name?.charAt(0)}.</p>
                              {b.user_phone && <p className="text-[10px] text-slate-400">{b.user_phone}</p>}
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase ${b.type === 'train' ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600' : 'bg-orange-50 dark:bg-orange-900/20 text-orange-600'}`}>
                            <span className="material-symbols-outlined text-sm">{b.type === 'train' ? 'train' : 'directions_bus'}</span>
                            {b.type}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                            <span className="font-bold">{b.from_city}</span>
                            <span className="material-symbols-outlined text-sm text-brand-green">arrow_forward</span>
                            <span className="font-bold">{b.to_city}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-center text-sm font-bold text-slate-900 dark:text-white">{b.seats_booked}</td>
                        <td className="px-6 py-4 text-center text-sm font-bold text-slate-900 dark:text-white">{b.total_price} <span className="text-[10px] text-slate-400">DA</span></td>
                        <td className="px-6 py-4 text-center">
                          <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider border ${statusColors[b.status] || statusColors.pending}`}>
                            {statusLabels[b.status] || b.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-xs text-slate-500">
                          {b.created_at ? format(new Date(b.created_at), 'dd MMM yyyy HH:mm', { locale: fr }) : '—'}
                        </td>
                      </motion.tr>
                    ))}
                  </AnimatePresence>
                ) : (
                  <tr>
                    <td colSpan={8} className="text-center py-16">
                      <div className="flex flex-col items-center gap-4">
                        <div className="w-14 h-14 bg-slate-50 dark:bg-slate-800 rounded-xl flex items-center justify-center border border-slate-100 dark:border-slate-700">
                          <span className="material-symbols-outlined text-slate-300 dark:text-slate-600 text-2xl">confirmation_number</span>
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
      )}
    </div>
  );
};

export default TransportManagement;
