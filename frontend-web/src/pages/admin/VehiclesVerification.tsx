import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminApi } from '../../services/api'
import { toast } from 'react-hot-toast'
import { useNavigate } from 'react-router-dom'

const resolveUrl = (path: string) => {
    if (!path) return ''
    if (path.startsWith('http')) return path
    const base = (import.meta.env.VITE_API_URL || 'http://localhost:8080').replace('/api', '')
    return `${base}${path.startsWith('/') ? '' : '/'}${path}`
}

const VehiclesVerification = () => {
    const navigate = useNavigate()
    const [filter, setFilter] = useState<'all' | 'pending' | 'verified'>('all')
    const queryClient = useQueryClient()

    // Modals state
    const [previewUrl, setPreviewUrl] = useState<{ url: string, type: 'image' | 'pdf' } | null>(null)
    const [carouselModal, setCarouselModal] = useState<{ photos: string[], currentIndex: number } | null>(null)

    const { data: vehicles, isLoading } = useQuery({
        queryKey: ['admin-vehicles', filter],
        queryFn: async () => {
            const response = await adminApi.getVehicles({
                status: filter === 'all' ? undefined : filter
            })
            return response.data.data
        }
    })

    const verifyMutation = useMutation({
        mutationFn: async (id: string) => { await adminApi.verifyVehicle(id) },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['admin-vehicles'] })
            toast.success('Véhicule approuvé ✅')
        }
    })

    const rejectMutation = useMutation({
        mutationFn: async (id: string) => { await adminApi.rejectVehicle(id) },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['admin-vehicles'] })
            toast.success('Véhicule rejeté ❌')
        }
    })

    const tabs = [
        { id: 'all', label: 'Tous', icon: 'view_list' },
        { id: 'pending', label: 'En attente', icon: 'pending_actions' },
        { id: 'verified', label: 'Vérifiés', icon: 'verified' },
    ]

    const getDocStatus = (docs: any[]) => {
        if (!docs || docs.length === 0) return { approved: 0, pending: 0, rejected: 0, total: 0 }
        return {
            approved: docs.filter((d: any) => d.status === 'approved').length,
            pending: docs.filter((d: any) => d.status === 'pending').length,
            rejected: docs.filter((d: any) => d.status === 'rejected').length,
            total: docs.length,
        }
    }

    const openDocumentPreview = (url: string) => {
        if (!url) {
            toast.error('Aucun fichier attaché à ce document');
            return;
        }
        const fullUrl = resolveUrl(url);
        const isPdf = fullUrl.toLowerCase().endsWith('.pdf');
        setPreviewUrl({ url: fullUrl, type: isPdf ? 'pdf' : 'image' });
    }

    const openPhotoCarousel = (photos: string[], mainImage: string | null) => {
        let photoUrls = photos.map(resolveUrl);
        if (photoUrls.length === 0 && mainImage) {
            photoUrls = [resolveUrl(mainImage)];
        }
        if (photoUrls.length === 0) return;
        setCarouselModal({ photos: photoUrls, currentIndex: 0 })
    }

    return (
        <div className="space-y-8 font-sans text-slate-800 dark:text-slate-100">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
                <div>
                    <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                        Vérification des <span className="text-brand-green">Véhicules</span>
                    </h1>
                    <p className="text-[10px] text-slate-500 font-bold uppercase tracking-[0.2em] mt-2">
                        Validation des documents et conformité
                    </p>
                </div>
                <div className="flex items-center gap-1 bg-white dark:bg-slate-900 rounded-xl p-1 border border-slate-200 dark:border-slate-800 shadow-sm">
                    {tabs.map((tab) => (
                        <button
                            key={tab.id}
                            onClick={() => setFilter(tab.id as any)}
                            className={`flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all ${
                                filter === tab.id
                                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20'
                                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800'
                                }`}
                        >
                            <span className="material-symbols-outlined text-sm">{tab.icon}</span>
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>

            {isLoading ? (
                <div className="flex flex-col items-center justify-center py-32 gap-6">
                    <div className="w-10 h-10 border-3 border-blue-600/20 border-t-blue-600 rounded-full animate-spin" />
                </div>
            ) : !vehicles?.length ? (
                <div className="text-center py-24 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
                    <div className="w-20 h-20 bg-slate-50 dark:bg-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-6 border border-slate-200 dark:border-slate-700">
                        <span className="material-symbols-outlined text-4xl text-slate-300 dark:text-slate-600">directions_car</span>
                    </div>
                    <p className="text-sm text-slate-500 font-bold">
                        Aucun véhicule trouvé
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                    <AnimatePresence mode="popLayout">
                        {vehicles.map((vehicle: any, i: number) => {
                            const docStatus = getDocStatus(vehicle.vehicleDocuments)
                            const vehiclePhotos = vehicle.photos || []
                            const photoUrls = vehiclePhotos.map((p: any) => p.url)
                            const mainPhoto = photoUrls[0] || vehicle.imageUrl

                            return (
                                <motion.div
                                    key={vehicle.id}
                                    initial={{ opacity: 0, y: 15 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -15 }}
                                    transition={{ delay: i * 0.05 }}
                                    className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm hover:shadow-xl transition-all flex flex-col group relative"
                                >
                                    {/* Driver Header — now clickable! */}
                                    <div 
                                        onClick={() => navigate('/admin/drivers')}
                                        className="p-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/10 flex justify-between items-center cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors group/driver"
                                    >
                                        <div className="flex gap-3 items-center">
                                            <div className="w-10 h-10 bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400 rounded-xl flex items-center justify-center font-bold text-sm shadow-inner group-hover/driver:scale-105 transition-transform">
                                                {vehicle.ownerName?.substring(0, 2).toUpperCase()}
                                            </div>
                                            <div>
                                                <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mb-0.5 flex items-center gap-1 group-hover/driver:text-blue-500 transition-colors">
                                                    Propriétaire <span className="material-symbols-outlined text-[12px]">open_in_new</span>
                                                </p>
                                                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white capitalize leading-none">
                                                    {vehicle.ownerName}
                                                </h3>
                                            </div>
                                        </div>
                                        <span className={`inline-flex items-center px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider border ${
                                                vehicle.isVerified
                                                    ? 'bg-green-50 text-green-700 border-green-200 dark:bg-green-900/20 dark:border-green-800'
                                                    : 'bg-orange-50 text-orange-600 border-orange-200 dark:bg-orange-900/20 dark:border-orange-800'
                                            }`}>
                                            {vehicle.isVerified ? 'Vérifié' : 'En attente'}
                                        </span>
                                    </div>

                                    {/* Vehicle Photo Container — now clickable! */}
                                    <div 
                                        onClick={() => openPhotoCarousel(photoUrls, vehicle.imageUrl)}
                                        className="relative h-48 bg-slate-100 dark:bg-slate-800 overflow-hidden cursor-pointer group/photo"
                                    >
                                        {mainPhoto ? (
                                            <>
                                                <img src={resolveUrl(mainPhoto)} alt="Véhicule" className="w-full h-full object-cover group-hover/photo:scale-105 transition-transform duration-700" />
                                                <div className="absolute inset-0 bg-black/0 group-hover/photo:bg-black/20 transition-colors flex items-center justify-center">
                                                    <span className="material-symbols-outlined text-white opacity-0 group-hover/photo:opacity-100 text-3xl drop-shadow-md">zoom_in</span>
                                                </div>
                                            </>
                                        ) : (
                                            <div className="w-full h-full flex flex-col items-center justify-center text-slate-300 dark:text-slate-600">
                                                <span className="material-symbols-outlined text-5xl mb-2">no_photography</span>
                                                <span className="text-[10px] font-bold uppercase tracking-widest">Aucune photo</span>
                                            </div>
                                        )}
                                        
                                        {/* Badge photo count */}
                                        {(vehiclePhotos.length > 0) && (
                                            <div className="absolute top-3 right-3 bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-lg flex items-center gap-1.5 text-white pointer-events-none">
                                                <span className="material-symbols-outlined text-[14px]">photo_library</span>
                                                <span className="text-[10px] font-bold">{vehiclePhotos.length}</span>
                                            </div>
                                        )}
                                    </div>

                                    {/* Vehicle Details */}
                                    <div className="p-6 flex-1 flex flex-col">
                                        <h4 className="text-xl font-black tracking-tight text-slate-900 dark:text-white uppercase">
                                            {vehicle.make} <span className="text-brand-green">{vehicle.model}</span>
                                        </h4>
                                        {vehicle.licensePlate && (
                                            <div className="mt-2 inline-flex items-center gap-2 bg-slate-900 dark:bg-slate-800 px-4 py-2 rounded-xl border border-slate-700">
                                                <span className="text-[9px] font-bold text-slate-500 uppercase">DZ</span>
                                                <span className="text-sm font-black text-white tracking-[0.2em] uppercase">{vehicle.licensePlate}</span>
                                            </div>
                                        )}
                                        <div className="flex items-center gap-3 mt-3">
                                            <span className="text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700">
                                                {vehicle.year}
                                            </span>
                                            <span className="text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 capitalize">
                                                {vehicle.color || '—'}
                                            </span>
                                            <span className="text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center gap-1">
                                                <span className="material-symbols-outlined text-[14px]">airline_seat_recline_normal</span>
                                                {vehicle.seats}
                                            </span>
                                        </div>

                                        {/* Document Status Section — now clickable! */}
                                        <div className="mt-6 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800 flex-1">
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Documents associés (Click)</p>
                                            
                                            {docStatus.total === 0 ? (
                                                <p className="text-xs font-medium text-slate-500 italic">Aucun document soumis</p>
                                            ) : (
                                                <div className="space-y-2">
                                                    {(vehicle.vehicleDocuments || []).map((doc: any, idx: number) => (
                                                        <div 
                                                            key={idx} 
                                                            onClick={() => openDocumentPreview(doc.file_url)}
                                                            className="flex justify-between items-center bg-white dark:bg-slate-900 py-2 px-3 rounded-lg border border-slate-100 dark:border-slate-700 cursor-pointer hover:border-blue-400 dark:hover:border-blue-500 transition-colors group/doc shadow-sm"
                                                            title="Voir le document"
                                                        >
                                                            <div className="flex items-center gap-2 overflow-hidden">
                                                                <span className="material-symbols-outlined text-[16px] text-slate-400 group-hover/doc:text-blue-500 transition-colors">description</span>
                                                                <span className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase truncate">
                                                                    {doc.type.replace('_', ' ')}
                                                                </span>
                                                            </div>
                                                            <span className={`flex items-center gap-1 text-[11px] font-bold ${
                                                                doc.status === 'approved' ? 'text-green-500' :
                                                                doc.status === 'rejected' ? 'text-red-500' : 'text-orange-500'
                                                            }`}>
                                                                {doc.status === 'approved' ? 'Approuvé' : doc.status === 'rejected' ? 'Rejeté' : 'En attente'}
                                                            </span>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Action Footer */}
                                    {!vehicle.isVerified && (
                                        <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/10 grid grid-cols-2 gap-3">
                                            <button
                                                onClick={() => verifyMutation.mutate(vehicle.id)}
                                                disabled={verifyMutation.isPending}
                                                className="flex-1 flex justify-center items-center gap-1.5 px-4 py-3 bg-brand-green text-white text-xs font-extrabold uppercase tracking-widest rounded-xl hover:bg-brand-dark transition-all shadow-md shadow-brand-green/20"
                                            >
                                                <span className="material-symbols-outlined text-[18px]">verified</span> Approuver
                                            </button>
                                            <button
                                                onClick={() => rejectMutation.mutate(vehicle.id)}
                                                disabled={rejectMutation.isPending}
                                                className="flex-1 flex justify-center items-center gap-1.5 px-4 py-3 bg-red-50 text-red-600 border border-red-200 dark:bg-red-900/20 dark:border-red-800 dark:text-red-400 text-xs font-extrabold uppercase tracking-widest rounded-xl hover:bg-red-100 dark:hover:bg-red-900/40 transition-all"
                                            >
                                                <span className="material-symbols-outlined text-[18px]">cancel</span> Rejeter
                                            </button>
                                        </div>
                                    )}
                                </motion.div>
                            )
                        })}
                    </AnimatePresence>
                </div>
            )}

            {/* Document Preview Modal */}
            <AnimatePresence>
                {previewUrl && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl">
                        <button 
                            onClick={() => setPreviewUrl(null)}
                            className="absolute top-6 right-6 w-12 h-12 bg-white/10 hover:bg-white/20 text-white rounded-full flex items-center justify-center transition-all z-10"
                        >
                            <span className="material-symbols-outlined text-2xl">close</span>
                        </button>
                        
                        <motion.div 
                            initial={{ opacity: 0, scale: 0.9, y: 20 }} 
                            animate={{ opacity: 1, scale: 1, y: 0 }} 
                            exit={{ opacity: 0, scale: 0.9, y: 20 }} 
                            className="relative z-10 w-full max-w-5xl h-[85vh] bg-slate-900 rounded-[2rem] shadow-2xl border border-white/10 overflow-hidden flex flex-col"
                        >
                            {previewUrl.type === 'image' ? (
                                <div className="flex-1 w-full h-full p-2 bg-black/50 flex items-center justify-center overflow-auto">
                                    <img 
                                        src={previewUrl.url} 
                                        className="max-w-full max-h-full object-contain rounded-xl" 
                                        alt="Document Preview" 
                                    />
                                </div>
                            ) : (
                                <iframe 
                                    src={previewUrl.url} 
                                    className="w-full h-full bg-white"
                                    title="Document Preview"
                                />
                            )}
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Carousel Modal */}
            <AnimatePresence>
                {carouselModal && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/90 backdrop-blur-2xl">
                        <div className="absolute top-6 right-6 flex items-center gap-4 z-20">
                            <span className="text-white font-bold text-sm bg-black/50 px-4 py-2 rounded-xl border border-white/10">
                                {carouselModal.currentIndex + 1} / {carouselModal.photos.length}
                            </span>
                            <button 
                                onClick={() => setCarouselModal(null)}
                                className="w-12 h-12 bg-white/10 hover:bg-white/20 text-white rounded-full flex items-center justify-center transition-all"
                            >
                                <span className="material-symbols-outlined text-2xl">close</span>
                            </button>
                        </div>
                        
                        <motion.div 
                            initial={{ opacity: 0, scale: 0.95 }} 
                            animate={{ opacity: 1, scale: 1 }} 
                            exit={{ opacity: 0, scale: 0.95 }} 
                            className="relative z-10 w-full max-w-6xl h-[80vh] flex items-center justify-center"
                        >
                            <img 
                                src={carouselModal.photos[carouselModal.currentIndex]} 
                                className="max-w-full max-h-full object-contain drop-shadow-2xl rounded-xl" 
                                alt={`Vehicle view ${carouselModal.currentIndex + 1}`} 
                            />

                            {/* Left Arrow */}
                            {carouselModal.photos.length > 1 && (
                                <button 
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setCarouselModal(prev => prev ? ({ ...prev, currentIndex: prev.currentIndex === 0 ? prev.photos.length - 1 : prev.currentIndex - 1 }) : null)
                                    }}
                                    className="absolute left-4 top-1/2 -translate-y-1/2 w-14 h-14 bg-white/10 hover:bg-blue-600 text-white rounded-full flex items-center justify-center transition-all backdrop-blur-md"
                                >
                                    <span className="material-symbols-outlined text-3xl">chevron_left</span>
                                </button>
                            )}

                            {/* Right Arrow */}
                            {carouselModal.photos.length > 1 && (
                                <button 
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setCarouselModal(prev => prev ? ({ ...prev, currentIndex: prev.currentIndex === prev.photos.length - 1 ? 0 : prev.currentIndex + 1 }) : null)
                                    }}
                                    className="absolute right-4 top-1/2 -translate-y-1/2 w-14 h-14 bg-white/10 hover:bg-blue-600 text-white rounded-full flex items-center justify-center transition-all backdrop-blur-md"
                                >
                                    <span className="material-symbols-outlined text-3xl">chevron_right</span>
                                </button>
                            )}
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    )
}

export default VehiclesVerification
