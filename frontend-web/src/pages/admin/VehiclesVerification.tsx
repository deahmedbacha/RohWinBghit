import { motion, AnimatePresence } from 'framer-motion'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminApi } from '../../services/api'
import { toast } from 'react-hot-toast'

const VehiclesVerification = () => {
    const queryClient = useQueryClient()

    const { data: vehicles, isLoading } = useQuery({
        queryKey: ['admin-unverified-vehicles'],
        queryFn: async () => {
            const response = await adminApi.getVehicles({ status: 'pending' })
            return response.data.data
        }
    })

    const verifyMutation = useMutation({
        mutationFn: async (id: string) => {
            await adminApi.verifyVehicle(id)
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['admin-unverified-vehicles'] })
            toast.success('Véhicule approuvé avec succès')
        }
    })

    const rejectMutation = useMutation({
        mutationFn: async (id: string) => {
            await adminApi.rejectVehicle(id)
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['admin-unverified-vehicles'] })
            toast.success('Véhicule rejeté')
        }
    })

    const getDocumentUrl = (path: string) => {
        if (!path) return '#'
        if (path.startsWith('http')) return path
        const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5001'
        return `${baseUrl.replace('/api', '')}${path.startsWith('/') ? '' : '/'}${path}`
    }

    return (
        <div className="space-y-12 pb-20 font-sans text-slate-800">
            {/* Header Area */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
                <div>
                    <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
                        Vérification <span className="text-brand-green">Véhicules</span>
                    </h1>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-2">
                        Validation des documents de conformité
                    </p>
                </div>

                <div className="bg-brand-green/10 border border-brand-green/20 px-6 py-3 rounded-2xl flex items-center gap-4">
                    <div className="w-10 h-10 bg-brand-green/20 rounded-xl flex items-center justify-center text-brand-green">
                        <span className="material-symbols-outlined text-xl">verified_user</span>
                    </div>
                    <div>
                        <p className="text-[10px] font-bold text-brand-green uppercase tracking-widest">Contrôle de Sécurité</p>
                        <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest leading-none mt-1">Examen manuel requis</p>
                    </div>
                </div>
            </div>

            {isLoading ? (
                <div className="flex flex-col items-center justify-center py-40 gap-6">
                    <span className="material-symbols-outlined text-4xl text-brand-green animate-spin">progress_activity</span>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Analyse des flux documentaires...</p>
                </div>
            ) : (vehicles === undefined || vehicles === null) ? (
                <div className="bg-red-50 border border-red-100 text-red-500 p-8 rounded-[2rem] flex items-center gap-6">
                    <span className="material-symbols-outlined text-3xl">error_outline</span>
                    <p className="font-bold text-xs uppercase tracking-widest">Erreur critique : Flux de données interrompu</p>
                </div>
            ) : (vehicles.length === 0) ? (
                <div className="bg-white rounded-[2.5rem] p-32 text-center border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
                    <div className="w-24 h-24 bg-slate-50 rounded-[2.5rem] flex items-center justify-center mx-auto mb-10 group border border-slate-100">
                        <span className="material-symbols-outlined text-4xl text-slate-400 group-hover:text-brand-green transition-colors">directions_car</span>
                    </div>
                    <h3 className="text-2xl font-extrabold text-slate-900 tracking-tight">Aucune demande en attente</h3>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-4">Tous les véhicules enregistrés sont à jour.</p>
                </div>
            ) : (
                <div className="grid gap-10">
                    <AnimatePresence mode="popLayout">
                        {vehicles?.map((vehicle: any) => (
                            <motion.div
                                key={vehicle.id}
                                layout
                                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.95, y: -20 }}
                                className="bg-white rounded-[2.5rem] p-10 border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] flex flex-col lg:grid lg:grid-cols-[1fr,1.2fr,1fr] items-center gap-12 group hover:shadow-xl transition-all duration-500"
                            >
                                {/* Left: Vehicle Identity */}
                                <div className="flex items-center gap-8 w-full">
                                    <div className="relative">
                                        <div className="w-28 h-28 bg-slate-50 rounded-[2.5rem] flex items-center justify-center text-slate-400 group-hover:text-brand-green transition-all duration-500 shadow-inner overflow-hidden border border-slate-100">
                                            <span className="material-symbols-outlined text-5xl">directions_car</span>
                                        </div>
                                        <div className="absolute -bottom-2 -right-2 px-3 py-1.5 bg-white text-brand-green border border-brand-green/20 rounded-xl text-[9px] font-bold uppercase tracking-widest shadow-lg">
                                            {vehicle.year}
                                        </div>
                                    </div>

                                    <div>
                                        <h3 className="text-2xl font-extrabold text-slate-900 tracking-tight uppercase leading-none">
                                            {vehicle.make} <span className="text-slate-400">{vehicle.model}</span>
                                        </h3>
                                        <div className="flex flex-wrap gap-4 mt-6">
                                            <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 rounded-xl text-[9px] font-bold text-slate-500 uppercase tracking-widest border border-slate-100">
                                                <div className={`w-2 h-2 rounded-full border border-slate-200`} style={{ backgroundColor: vehicle.color.toLowerCase() }}></div>
                                                {vehicle.color}
                                            </div>
                                            <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 rounded-xl text-[10px] font-bold text-slate-700 border border-slate-100 tracking-widest">
                                                {vehicle.licensePlateMasked || vehicle.licensePlate || '--- ---'}
                                            </div>
                                        </div>
                                        <div className="mt-6 flex items-center gap-2">
                                            <span className="material-symbols-outlined text-sm text-slate-400">person</span>
                                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Propriétaire :</span>
                                            <span className="text-[11px] font-bold text-slate-900 uppercase">{vehicle.ownerName || 'Conducteur Lambda'}</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Center: Document Access */}
                                <div className="grid grid-cols-2 gap-6 w-full py-8 border-t border-b lg:border-t-0 lg:border-b-0 lg:border-l lg:border-r border-slate-100 px-10">
                                    <div className="space-y-4">
                                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest ml-1">Document 01</p>
                                        <a
                                            href={getDocumentUrl(vehicle.documents?.insurance)}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className={`flex items-center justify-between p-4 h-full rounded-2xl border transition-all ${vehicle.documents?.insurance
                                                ? 'bg-slate-50 border-slate-200 hover:border-brand-green/50 text-slate-900 hover:bg-slate-100'
                                                : 'bg-transparent border-dashed border-slate-200 text-slate-400 cursor-not-allowed'}`}
                                        >
                                            <div className="flex items-center gap-4">
                                                <span className={`material-symbols-outlined text-2xl ${vehicle.documents?.insurance ? 'text-brand-green' : 'text-slate-300'}`}>description</span>
                                                <div className="text-left">
                                                    <p className="text-xs font-bold uppercase tracking-tight">Assurance</p>
                                                    <p className="text-[9px] text-slate-400 font-bold mt-0.5 uppercase">PDF/IMG</p>
                                                </div>
                                            </div>
                                            {vehicle.documents?.insurance && <span className="material-symbols-outlined text-sm text-slate-400 group-hover:translate-x-1 transition-transform">arrow_forward</span>}
                                        </a>
                                    </div>
                                    <div className="space-y-4">
                                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest ml-1">Document 02</p>
                                        <a
                                            href={getDocumentUrl(vehicle.documents?.registration)}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className={`flex items-center justify-between p-4 h-full rounded-2xl border transition-all ${vehicle.documents?.registration
                                                ? 'bg-slate-50 border-slate-200 hover:border-brand-green/50 text-slate-900 hover:bg-slate-100'
                                                : 'bg-transparent border-dashed border-slate-200 text-slate-400 cursor-not-allowed'}`}
                                        >
                                            <div className="flex items-center gap-4">
                                                <span className={`material-symbols-outlined text-2xl ${vehicle.documents?.registration ? 'text-brand-green' : 'text-slate-300'}`}>description</span>
                                                <div className="text-left">
                                                    <p className="text-xs font-bold uppercase tracking-tight">Carte Grise</p>
                                                    <p className="text-[9px] text-slate-400 font-bold mt-0.5 uppercase">PDF/IMG</p>
                                                </div>
                                            </div>
                                            {vehicle.documents?.registration && <span className="material-symbols-outlined text-sm text-slate-400 group-hover:translate-x-1 transition-transform">arrow_forward</span>}
                                        </a>
                                    </div>
                                </div>

                                {/* Right: Decision Actions */}
                                <div className="flex lg:flex-col gap-4 w-full h-full lg:pl-10">
                                    <button
                                        onClick={() => verifyMutation.mutate(vehicle.id)}
                                        disabled={verifyMutation.isPending || rejectMutation.isPending}
                                        className="flex-1 w-full py-5 bg-brand-green text-white rounded-2xl font-bold text-[10px] uppercase tracking-[0.2em] hover:bg-brand-dark hover:-translate-y-0.5 active:scale-95 transition-all shadow-lg shadow-brand-green/20 flex items-center justify-center gap-2 disabled:opacity-50 disabled:transform-none"
                                    >
                                        {verifyMutation.isPending ? (
                                            <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                        ) : (
                                            <span className="material-symbols-outlined text-lg">check_circle</span>
                                        )}
                                        Approuver
                                    </button>
                                    <button
                                        onClick={() => rejectMutation.mutate(vehicle.id)}
                                        disabled={verifyMutation.isPending || rejectMutation.isPending}
                                        className="flex-1 w-full py-5 bg-red-50 text-red-500 border border-red-100 rounded-2xl font-bold text-[10px] uppercase tracking-[0.2em] hover:bg-red-100/50 hover:-translate-y-0.5 active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:transform-none"
                                    >
                                        <span className="material-symbols-outlined text-lg">cancel</span>
                                        Rejeter
                                    </button>
                                </div>
                            </motion.div>
                        ))}
                    </AnimatePresence>
                </div>
            )}
        </div>
    )
}

export default VehiclesVerification
