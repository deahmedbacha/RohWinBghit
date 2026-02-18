import { motion } from 'framer-motion'
import { useQuery } from '@tanstack/react-query'
import { adminApi } from '../../services/api'

const TripsMonitoring = () => {
    const { data: trips, isLoading } = useQuery({
        queryKey: ['admin-active-trips'],
        queryFn: async () => {
            const response = await adminApi.getTrips({ status: 'active' })
            return response.data.data
        },
        refetchInterval: 30000 // Refresh every 30 seconds
    })

    return (
        <div className="space-y-12 pb-20 font-sans text-slate-800">
            {/* Header / Live Stats */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
                <div>
                    <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
                        Surveillance <span className="text-brand-green">Live</span>
                    </h1>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-2">
                        Flux de données en temps réel des trajets actifs
                    </p>
                </div>

                <div className="flex items-center gap-6">
                    <div className="flex items-center gap-3 px-5 py-3 bg-white border border-slate-100 rounded-2xl shadow-sm group">
                        <span className="material-symbols-outlined text-brand-green animate-pulse">activity_zone</span>
                        <div>
                            <p className="text-[10px] font-bold text-slate-900 uppercase tracking-widest leading-none">Canal Actif</p>
                            <p className="text-[8px] text-slate-400 font-bold uppercase mt-1">Rafraîchissement : 30s</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-4">
                        <div className="relative group">
                            <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-brand-green transition-all">search</span>
                            <input
                                type="text"
                                placeholder="Tracking ID / Ville..."
                                className="pl-12 pr-6 py-3 bg-white border border-slate-200 rounded-xl focus:border-brand-green/30 focus:ring-4 focus:ring-brand-green/10 outline-none transition-all w-64 text-[10px] font-bold uppercase tracking-widest text-slate-900 placeholder:text-slate-400 shadow-sm"
                            />
                        </div>
                        <button className="w-12 h-12 bg-white border border-slate-200 rounded-xl flex items-center justify-center text-slate-400 hover:text-brand-green hover:border-brand-green/30 transition-all shadow-sm">
                            <span className="material-symbols-outlined">filter_alt</span>
                        </button>
                    </div>
                </div>
            </div>

            {isLoading ? (
                <div className="flex flex-col items-center justify-center py-40 gap-6">
                    <div className="relative">
                        <span className="material-symbols-outlined text-4xl text-brand-green animate-spin">progress_activity</span>
                        <span className="material-symbols-outlined text-brand-green absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-sm">navigation</span>
                    </div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest animate-pulse">Synchronisation satellite en cours...</p>
                </div>
            ) : trips?.length === 0 ? (
                <div className="bg-white rounded-[2.5rem] p-32 text-center border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
                    <div className="w-24 h-24 bg-slate-50 rounded-[2.5rem] flex items-center justify-center mx-auto mb-10 border border-slate-100">
                        <span className="material-symbols-outlined text-4xl text-slate-400">map</span>
                    </div>
                    <h3 className="text-2xl font-extrabold text-slate-900 tracking-tight">Silence Radio</h3>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-4">Aucun trajet actif sur le réseau pour le moment.</p>
                </div>
            ) : (
                <div className="grid gap-10">
                    {trips?.map((trip: any) => (
                        <motion.div
                            key={trip.id}
                            initial={{ opacity: 0, scale: 0.98, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            className="bg-white rounded-[2.5rem] p-8 border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] lg:grid lg:grid-cols-4 gap-12 items-center group hover:shadow-xl transition-all duration-500 relative overflow-hidden"
                        >
                            <div className="absolute top-0 right-0 p-24 bg-brand-green/5 blur-[80px] rounded-full translate-x-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>

                            {/* Status and ID */}
                            <div className="lg:col-span-1 pr-8 relative z-10 flex lg:flex-col gap-6 lg:gap-8 items-center lg:items-start h-full border-r border-slate-50 lg:border-r-0 lg:border-b-0 border-b pb-6 lg:pb-0">
                                <div className="flex items-center gap-4">
                                    <div className="w-14 h-14 bg-slate-50 rounded-[1.5rem] flex items-center justify-center text-brand-green group-hover:bg-brand-green group-hover:text-white transition-all duration-500 shadow-sm border border-slate-100">
                                        <span className="material-symbols-outlined text-2xl">navigation</span>
                                    </div>
                                    <div>
                                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 leading-none">Status Signal</p>
                                        <span className="inline-flex items-center px-3 py-1 rounded-lg text-[9px] font-bold bg-brand-green/10 text-brand-green border border-brand-green/20 uppercase tracking-widest">
                                            {trip.status}
                                        </span>
                                    </div>
                                </div>
                                <div className="hidden lg:block">
                                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1 leading-none">Tracking ID</p>
                                    <p className="text-xs font-bold text-slate-900 font-mono tracking-tight uppercase">{trip.id.substring(0, 16).replace(/(.{4})/g, '$1 ')}</p>
                                </div>
                            </div>

                            {/* Trip Visualizer */}
                            <div className="lg:col-span-2 relative z-10 py-6 lg:py-0">
                                <div className="flex items-start justify-between relative">
                                    {/* Departure */}
                                    <div className="flex flex-col items-center flex-1 max-w-[150px]">
                                        <div className="w-3 h-3 rounded-full bg-slate-200 border-2 border-slate-300 relative z-10 mb-4 group-hover:bg-brand-green group-hover:border-brand-green transition-colors"></div>
                                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Départ</p>
                                        <h4 className="text-lg font-extrabold text-slate-900 tracking-tight text-center uppercase">{trip.from_city}</h4>
                                    </div>

                                    {/* Progress Line */}
                                    <div className="flex-1 px-4 mt-1.5 relative">
                                        <div className="relative h-[2px] bg-slate-100 w-full rounded-full overflow-hidden">
                                            <div className="absolute top-0 left-0 h-full w-full bg-slate-200"></div>
                                            <motion.div
                                                animate={{ x: ['-100%', '100%'] }}
                                                transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
                                                className="absolute top-0 left-0 h-full w-1/3 bg-gradient-to-r from-transparent via-brand-green to-transparent opacity-50"
                                            ></motion.div>
                                        </div>
                                        <motion.div
                                            animate={{ x: ['0%', '100%'] }}
                                            transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
                                            className="absolute -top-3 left-0 text-brand-green opacity-0 group-hover:opacity-100 transition-opacity"
                                        >
                                            <span className="material-symbols-outlined text-lg rotate-90">navigation</span>
                                        </motion.div>

                                        <div className="flex justify-center mt-6">
                                            <div className="bg-slate-50 px-4 py-1.5 rounded-lg border border-slate-100 text-[9px] font-bold text-brand-green uppercase tracking-widest shadow-sm">
                                                En Transit
                                            </div>
                                        </div>
                                    </div>

                                    {/* Destination */}
                                    <div className="flex flex-col items-center flex-1 max-w-[150px]">
                                        <div className="w-3 h-3 rounded-full bg-slate-200 border-2 border-slate-300 relative z-10 mb-4 group-hover:bg-brand-green group-hover:border-brand-green transition-colors">
                                            <div className="absolute inset-0 bg-brand-green/40 rounded-full animate-ping opacity-0 group-hover:opacity-100"></div>
                                        </div>
                                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Arrivée</p>
                                        <h4 className="text-lg font-extrabold text-slate-900 tracking-tight text-center uppercase">{trip.to_city}</h4>
                                    </div>
                                </div>
                            </div>

                            {/* Info and Actions */}
                            <div className="lg:col-span-1 flex items-center justify-end gap-6 relative z-10 border-t lg:border-t-0 border-slate-100 pt-6 lg:pt-0">
                                <div className="text-right">
                                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Détails Voyage</p>
                                    <div className="flex flex-col gap-1">
                                        <div className="flex items-center justify-end gap-2 text-slate-900 font-bold text-xs tracking-tight">
                                            {trip.driver_name || 'Conducteur'}
                                            <span className="material-symbols-outlined text-sm text-brand-green">person</span>
                                        </div>
                                        <div className="flex items-center justify-end gap-2 text-slate-500 font-bold text-[10px] uppercase tracking-widest">
                                            {trip.available_seats} Places Libres
                                            <span className="material-symbols-outlined text-sm text-slate-300">event_seat</span>
                                        </div>
                                    </div>
                                </div>

                                <button className="w-12 h-12 bg-slate-50 hover:bg-white border border-slate-200 hover:border-brand-green/30 rounded-2xl flex items-center justify-center transition-all group/btn shadow-sm hover:shadow-md">
                                    <span className="material-symbols-outlined text-slate-400 group-hover/btn:text-brand-green">more_vert</span>
                                </button>
                            </div>
                        </motion.div>
                    ))}
                </div>
            )}
        </div>
    )
}

export default TripsMonitoring
