import { useState, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { vehiclesApi } from '../../services/api'
import toast from 'react-hot-toast'
import { cn } from '@/utils/cn'
import { resolveMediaUrl } from '../../utils/media'

/* ── Zod Schema ────────────────────────────────────────────────── */
const vehicleSchema = z.object({
    make: z.string().min(2, 'Marque requise'),
    model: z.string().min(1, 'Modèle requis'),
    year: z.number().int().min(1990).max(new Date().getFullYear() + 1).optional(),
    color: z.string().min(2, 'Couleur requise'),
    licensePlate: z.string().min(1, 'Plaque requise').max(20),
    condition: z.enum(['new', 'excellent', 'good', 'fair']).optional(),
    vehicleType: z.enum(['economy', 'standard', 'comfort', 'premium']).optional(),
    seats: z.number().int().min(1).max(9).optional(),
    hasAc: z.boolean().optional(),
    hasWifi: z.boolean().optional(),
    allowsPets: z.boolean().optional(),
    allowsSmoking: z.boolean().optional(),
    imageUrl: z.string().optional(),
})
type VehicleFormData = z.infer<typeof vehicleSchema>

/* ── Constants ─────────────────────────────────────────────────── */
const CONDITION: Record<string, { label: string; emoji: string }> = {
    new: { label: 'Neuf', emoji: '💎' },
    excellent: { label: 'Excellent', emoji: '✨' },
    good: { label: 'Bon état', emoji: '✅' },
    fair: { label: 'Moyen', emoji: '⚙️' },
}
const TYPE_LABEL: Record<string, string> = {
    economy: 'Économique', standard: 'Standard', comfort: 'Confort', premium: 'Premium',
}
const DOC_TYPES = [
    { key: 'carte_grise', label: 'Carte Grise', icon: 'description' },
    { key: 'assurance', label: 'Assurance', icon: 'verified_user' },
    { key: 'controle_technique', label: 'Contrôle Technique', icon: 'fact_check' },
]

/* ── Photo Carousel ────────────────────────────────────────────── */
const PhotoCarousel: React.FC<{ photos: any[]; className?: string }> = ({ photos, className }) => {
    const [idx, setIdx] = useState(0)
    const urls = photos.map((p: any) => resolveMediaUrl(p.url)).filter(Boolean)
    if (urls.length === 0) return (
        <div className={cn('flex items-center justify-center bg-slate-800/60 border border-white/5', className)}>
            <span className="material-symbols-outlined text-5xl text-slate-600">directions_car</span>
        </div>
    )
    return (
        <div className={cn('relative overflow-hidden group', className)}>
            <img src={urls[idx]} className="w-full h-full object-cover transition-all duration-700" alt="" />
            {urls.length > 1 && (
                <>
                    <button onClick={(e) => { e.stopPropagation(); setIdx((idx - 1 + urls.length) % urls.length) }}
                        className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/50 backdrop-blur-xl text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all hover:bg-black/80">
                        <span className="material-symbols-outlined text-sm">chevron_left</span>
                    </button>
                    <button onClick={(e) => { e.stopPropagation(); setIdx((idx + 1) % urls.length) }}
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/50 backdrop-blur-xl text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all hover:bg-black/80">
                        <span className="material-symbols-outlined text-sm">chevron_right</span>
                    </button>
                    <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1.5">
                        {urls.map((_, i) => (
                            <button key={i} onClick={(e) => { e.stopPropagation(); setIdx(i) }}
                                className={cn('w-1.5 h-1.5 rounded-full transition-all', i === idx ? 'bg-brand-green w-4' : 'bg-white/40 hover:bg-white/70')} />
                        ))}
                    </div>
                </>
            )}
            <div className="absolute top-2 right-2 bg-black/40 backdrop-blur-md px-2 py-0.5 rounded-lg text-[9px] font-bold text-white/70">
                {idx + 1}/{urls.length}
            </div>
        </div>
    )
}

/* ── Feature Toggle ────────────────────────────────────────────── */
const FeatureToggle: React.FC<{
    icon: string; label: string; checked: boolean; onChange: (v: boolean) => void
}> = ({ icon, label, checked, onChange }) => (
    <button type="button" onClick={() => onChange(!checked)}
        className={cn('flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition-all',
            checked ? 'bg-brand-green/10 text-brand-green border-brand-green/20'
                : 'bg-slate-800/50 text-slate-500 border-white/5 hover:border-brand-green/30')}>
        <span className="material-symbols-outlined text-sm">{icon}</span>{label}
    </button>
)

/* ═══════════════════════════════════════════════════════════════ */
/*                        MAIN COMPONENT                         */
/* ═══════════════════════════════════════════════════════════════ */
const MyVehicles = () => {
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [expandedVehicle, setExpandedVehicle] = useState<string | null>(null)
    const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null)
    const [imagePreview, setImagePreview] = useState<string | null>(null)
    const [isUploading, setIsUploading] = useState(false)
    const [docModalOpen, setDocModalOpen] = useState(false)
    const [photoFiles, setPhotoFiles] = useState<File[]>([])
    const [photoPreviews, setPhotoPreviews] = useState<string[]>([])
    const fileInputRef = useRef<HTMLInputElement>(null)
    const photoInputRef = useRef<HTMLInputElement>(null)
    const queryClient = useQueryClient()

    /* ── Queries ──────────────────────────────────────────────── */
    const { data: vehicles, isLoading } = useQuery({
        queryKey: ['my-vehicles'],
        queryFn: async () => { const r = await vehiclesApi.getMyVehicles(); return r.data.data },
    })

    const selectedVehicle = vehicles?.find((v: any) => v.id === selectedVehicleId) || vehicles?.[0]

    const { data: vehiclePhotos } = useQuery({
        queryKey: ['vehicle-photos', selectedVehicle?.id],
        queryFn: async () => { if (!selectedVehicle?.id) return []; const r = await vehiclesApi.getPhotos(selectedVehicle.id); return r.data.data },
        enabled: !!selectedVehicle?.id,
    })

    const { data: vehicleDocs } = useQuery({
        queryKey: ['vehicle-docs', selectedVehicle?.id],
        queryFn: async () => { if (!selectedVehicle?.id) return []; const r = await vehiclesApi.getDocuments(selectedVehicle.id); return r.data.data },
        enabled: !!selectedVehicle?.id,
    })

    // Pre-fetch photos for each vehicle (for card carousels)
    const getPhotosForVehicle = (vehicleId: string) => {
        const { data } = useQuery({
            queryKey: ['vehicle-photos', vehicleId],
            queryFn: async () => { const r = await vehiclesApi.getPhotos(vehicleId); return r.data.data },
            enabled: !!vehicleId,
        })
        return data || []
    }

    /* ── Mutations ────────────────────────────────────────────── */
    const createMutation = useMutation({
        mutationFn: async (data: VehicleFormData) => {
            const res = await vehiclesApi.create(data as any)
            const newVehicle = res.data.data
            // Upload photos if any were selected
            if (photoFiles.length > 0 && newVehicle?.id) {
                const fd = new FormData()
                const labels = ['front', 'back', 'interior', 'other']
                photoFiles.forEach((f, i) => { fd.append('photos', f); fd.append('labels', labels[i] || 'other') })
                await vehiclesApi.uploadPhotos(newVehicle.id, fd)
            }
            return newVehicle
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['my-vehicles'] })
            toast.success('Véhicule ajouté avec succès ✨')
            setIsModalOpen(false); reset(); setImagePreview(null); setPhotoFiles([]); setPhotoPreviews([])
        },
        onError: (e: any) => toast.error(e.response?.data?.message || "Erreur lors de l'ajout"),
    })

    const deleteMutation = useMutation({
        mutationFn: (id: string) => vehiclesApi.delete(id),
        onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['my-vehicles'] }); toast.success('Véhicule supprimé') },
    })

    const setPrimaryMutation = useMutation({
        mutationFn: (id: string) => vehiclesApi.setPrimary(id),
        onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['my-vehicles'] }); toast.success('Véhicule principal configuré ✨') },
    })

    const uploadDocMutation = useMutation({
        mutationFn: async ({ vehicleId, documentType, file }: { vehicleId: string; documentType: string; file: File }) => {
            const fd = new FormData(); fd.append('document', file); fd.append('documentType', documentType)
            return vehiclesApi.uploadDocument(vehicleId, fd)
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['vehicle-docs'] })
            toast.success('Document envoyé ✅')
        },
        onError: () => toast.error('Échec de l\'envoi du document'),
    })

    const deletePhotoMutation = useMutation({
        mutationFn: ({ vehicleId, photoId }: { vehicleId: string; photoId: string }) =>
            vehiclesApi.deletePhoto(vehicleId, photoId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['vehicle-photos'] })
            toast.success('Photo supprimée')
        },
    })

    /* ── Form ─────────────────────────────────────────────────── */
    const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm<VehicleFormData>({
        resolver: zodResolver(vehicleSchema),
        defaultValues: { year: new Date().getFullYear(), condition: 'good', vehicleType: 'standard', seats: 4, hasAc: true, hasWifi: false, allowsPets: false, allowsSmoking: false },
    })
    const wf = { hasAc: watch('hasAc') ?? true, hasWifi: watch('hasWifi') ?? false, allowsPets: watch('allowsPets') ?? false, allowsSmoking: watch('allowsSmoking') ?? false }

    /* ── Image upload (legacy single) ─────────────────────────── */
    const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]; if (!file) return
        const reader = new FileReader(); reader.onloadend = () => setImagePreview(reader.result as string); reader.readAsDataURL(file)
        setIsUploading(true)
        const fd = new FormData(); fd.append('vehicleImage', file)
        try { const r = await vehiclesApi.uploadImage(fd); setValue('imageUrl', r.data.data.imageUrl); toast.success('Image prête') }
        catch { toast.error('Échec du transfert'); setImagePreview(null) }
        finally { setIsUploading(false) }
    }

    /* ── Multi-photo selection ─────────────────────────────────── */
    const handlePhotoSelection = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || [])
        setPhotoFiles(prev => [...prev, ...files].slice(0, 8))
        files.forEach(f => { const r = new FileReader(); r.onloadend = () => setPhotoPreviews(prev => [...prev, r.result as string].slice(0, 8)); r.readAsDataURL(f) })
    }, [])

    const removePhotoPreview = (idx: number) => {
        setPhotoFiles(prev => prev.filter((_, i) => i !== idx))
        setPhotoPreviews(prev => prev.filter((_, i) => i !== idx))
    }

    const onSubmit = (data: VehicleFormData) => createMutation.mutate(data)

    /* ── Document helpers ─────────────────────────────────────── */
    const getDocStatus = (type: string) => {
        const doc = vehicleDocs?.find((d: any) => d.type === type)
        return doc || null
    }
    const approvedCount = vehicleDocs?.filter((d: any) => d.status === 'approved').length || 0
    const totalDocs = DOC_TYPES.length

    /* ═════════════════════════ RENDER ════════════════════════════ */
    return (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-10 pb-24">

            {/* ── Header ───────────────────────────────────────── */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div>
                    <h1 className="text-3xl font-extrabold text-white tracking-tight italic">
                        Gestion des <span className="text-brand-green">Véhicules</span>
                    </h1>
                    <p className="text-sm text-slate-400 font-medium mt-1.5">Enregistrez et gérez vos véhicules pour proposer vos trajets.</p>
                </div>
                <button onClick={() => setIsModalOpen(true)}
                    className="flex items-center justify-center gap-2 px-6 py-3 bg-brand-green text-white text-sm font-bold rounded-2xl hover:bg-brand-dark transition-all shadow-lg shadow-brand-green/20 w-full md:w-auto group">
                    <span className="material-symbols-outlined text-base group-hover:rotate-90 transition-transform">add</span>
                    Ajouter un véhicule
                </button>
            </div>

            {/* ── Main Grid ────────────────────────────────────── */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

                {/* ═══ Left: Vehicle List ════════════════════════ */}
                <div className="lg:col-span-7 space-y-6">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="w-1 h-6 bg-brand-green rounded-full" />
                            <h2 className="text-xs font-black text-white uppercase tracking-widest">Vos véhicules</h2>
                        </div>
                        <span className="px-3 py-1 bg-white/5 backdrop-blur-lg rounded-full text-[10px] font-bold text-slate-400 uppercase tracking-widest border border-white/5">
                            {vehicles?.length || 0} Unité{(vehicles?.length || 0) !== 1 ? 's' : ''}
                        </span>
                    </div>

                    {isLoading ? (
                        <div className="py-24 flex flex-col items-center gap-5 bg-white/[0.03] backdrop-blur-xl rounded-3xl border border-white/5">
                            <div className="w-12 h-12 border-4 border-white/10 border-t-brand-green rounded-full animate-spin" />
                            <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Chargement...</p>
                        </div>
                    ) : vehicles?.length === 0 ? (
                        <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
                            className="bg-white/[0.03] backdrop-blur-xl rounded-3xl p-16 text-center border border-white/5 group">
                            <div className="w-24 h-24 bg-white/5 rounded-3xl flex items-center justify-center mx-auto mb-6 border border-white/10 group-hover:rotate-6 transition-transform">
                                <span className="material-symbols-outlined text-5xl text-slate-600">directions_car</span>
                            </div>
                            <h3 className="text-xl font-bold text-white mb-2">Garage Vide</h3>
                            <p className="text-sm text-slate-500 max-w-xs mx-auto leading-relaxed mb-8">
                                Votre flotte est actuellement inactive. Ajoutez un véhicule pour commencer.
                            </p>
                            <button onClick={() => setIsModalOpen(true)}
                                className="flex items-center gap-2 px-6 py-3 bg-brand-green text-white font-bold rounded-2xl hover:bg-brand-dark transition-colors shadow-lg shadow-brand-green/20 text-sm mx-auto">
                                <span className="material-symbols-outlined text-base">add</span>Commencer
                            </button>
                        </motion.div>
                    ) : (
                        <div className="space-y-5">
                            <AnimatePresence>
                                {vehicles?.map((vehicle: any, index: number) => (
                                    <VehicleCard key={vehicle.id} vehicle={vehicle} index={index}
                                        isExpanded={expandedVehicle === vehicle.id}
                                        isSelected={selectedVehicle?.id === vehicle.id}
                                        onSelect={() => setSelectedVehicleId(vehicle.id)}
                                        onToggleExpand={() => setExpandedVehicle(expandedVehicle === vehicle.id ? null : vehicle.id)}
                                        onSetPrimary={() => setPrimaryMutation.mutate(vehicle.id)}
                                        onDelete={() => { if (window.confirm('Retirer ce véhicule ?')) deleteMutation.mutate(vehicle.id) }}
                                        getPhotosForVehicle={getPhotosForVehicle}
                                    />
                                ))}
                            </AnimatePresence>
                        </div>
                    )}
                </div>

                {/* ═══ Right: Certifications ═════════════════════ */}
                <div className="lg:col-span-5 space-y-5">
                    {/* Certification Panel */}
                    <div className="relative rounded-3xl overflow-hidden">
                        {/* Glass background */}
                        <div className="absolute inset-0 bg-gradient-to-br from-slate-900/90 via-slate-800/80 to-slate-900/90 backdrop-blur-2xl" />
                        <div className="absolute top-0 right-0 w-64 h-64 bg-brand-green/10 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/2 pointer-events-none" />
                        <div className="absolute bottom-0 left-0 w-48 h-48 bg-brand-green/5 rounded-full blur-[80px] translate-y-1/2 -translate-x-1/2 pointer-events-none" />

                        <div className="relative z-10 p-8 space-y-6 border border-white/10 rounded-3xl">
                            {/* Header */}
                            <div className="space-y-3">
                                <div className="w-12 h-12 bg-brand-green/10 rounded-2xl border border-brand-green/20 flex items-center justify-center">
                                    <span className="material-symbols-outlined text-2xl text-brand-green">shield</span>
                                </div>
                                <h3 className="text-xl font-bold text-white tracking-tight leading-tight">
                                    Centre de <br /><span className="text-brand-green font-extrabold">Certifications</span>
                                </h3>
                                {selectedVehicle && (
                                    <p className="text-xs text-white/30 font-semibold">
                                        {selectedVehicle.make} {selectedVehicle.model} {selectedVehicle.year ? `• ${selectedVehicle.year}` : ''}
                                    </p>
                                )}
                            </div>

                            {/* Progress bar */}
                            {selectedVehicle && (
                                <div className="space-y-2">
                                    <div className="flex justify-between items-center">
                                        <span className="text-[10px] font-bold text-white/40 uppercase tracking-widest">Progression</span>
                                        <span className="text-xs font-bold text-brand-green">{approvedCount}/{totalDocs}</span>
                                    </div>
                                    <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                                        <motion.div initial={{ width: 0 }} animate={{ width: `${(approvedCount / totalDocs) * 100}%` }}
                                            transition={{ duration: 0.8, ease: 'easeOut' }}
                                            className="h-full bg-gradient-to-r from-brand-green to-emerald-400 rounded-full" />
                                    </div>
                                </div>
                            )}

                            {/* Document rows */}
                            {selectedVehicle ? (
                                <div className="space-y-3">
                                    {DOC_TYPES.map((dt) => {
                                        const doc = getDocStatus(dt.key)
                                        const status = doc?.status || 'missing'
                                        const statusConfig: Record<string, { label: string; color: string; dot: string }> = {
                                            missing: { label: 'Non envoyé', color: 'text-slate-500', dot: 'bg-slate-500' },
                                            pending: { label: 'En attente', color: 'text-amber-400', dot: 'bg-amber-400' },
                                            approved: { label: 'Approuvé', color: 'text-brand-green', dot: 'bg-brand-green' },
                                            rejected: { label: 'Rejeté', color: 'text-red-400', dot: 'bg-red-400' },
                                        }
                                        const sc = statusConfig[status]

                                        return (
                                            <div key={dt.key} className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 hover:bg-white/[0.06] transition-all group">
                                                <div className="flex items-center justify-between">
                                                    <div className="flex items-center gap-3">
                                                        <div className={cn('w-9 h-9 rounded-xl bg-white/5 flex items-center justify-center group-hover:scale-110 transition-transform', sc.color)}>
                                                            <span className="material-symbols-outlined text-lg">{dt.icon}</span>
                                                        </div>
                                                        <div>
                                                            <span className="text-xs font-bold tracking-wider uppercase text-white/60 block">{dt.label}</span>
                                                            {doc?.file_name && <span className="text-[9px] text-white/20 truncate block max-w-[140px]">{doc.file_name}</span>}
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <span className={cn('w-2 h-2 rounded-full animate-pulse', sc.dot)} />
                                                        <span className={cn('text-[9px] font-black uppercase tracking-widest', sc.color)}>{sc.label}</span>
                                                    </div>
                                                </div>
                                                {status === 'rejected' && doc?.rejection_reason && (
                                                    <div className="mt-2 px-3 py-2 bg-red-500/10 border border-red-500/20 rounded-xl">
                                                        <p className="text-[10px] text-red-400 font-medium">Motif: {doc.rejection_reason}</p>
                                                    </div>
                                                )}
                                            </div>
                                        )
                                    })}
                                </div>
                            ) : (
                                <div className="text-center py-6">
                                    <p className="text-xs text-white/20 font-semibold">Ajoutez un véhicule pour gérer les certifications</p>
                                </div>
                            )}

                            <button onClick={() => setDocModalOpen(true)} disabled={!selectedVehicle}
                                className="w-full py-3.5 rounded-2xl bg-brand-green text-white text-[10px] font-black uppercase tracking-widest shadow-xl shadow-brand-green/20 hover:shadow-brand-green/40 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-30">
                                Mettre à jour les documents
                            </button>
                        </div>
                    </div>

                    {/* Premium Tip */}
                    <div className="bg-white/[0.03] backdrop-blur-xl rounded-3xl p-6 border border-white/5 relative overflow-hidden">
                        <div className="flex gap-4 items-start">
                            <div className="w-12 h-12 bg-brand-green/10 text-brand-green rounded-2xl flex items-center justify-center flex-shrink-0 border border-brand-green/20">
                                <span className="material-symbols-outlined text-2xl">stars</span>
                            </div>
                            <div>
                                <h4 className="text-sm font-bold text-white tracking-tight mb-1">Standard Premium</h4>
                                <p className="text-xs text-slate-400 leading-relaxed">
                                    Les conducteurs avec des véhicules <span className="text-brand-green font-bold">{'>'} 2018</span> reçoivent en moyenne <span className="text-white font-bold">2.5x</span> plus de demandes.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* ═══════════ ADD VEHICLE MODAL ═══════════════════════ */}
            <AnimatePresence>
                {isModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsModalOpen(false)} className="absolute inset-0 bg-black/70 backdrop-blur-2xl" />
                        <motion.div initial={{ opacity: 0, scale: 0.95, y: 30 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 30 }}
                            className="relative bg-slate-900 rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] border border-white/10">
                            {/* Header */}
                            <div className="p-6 border-b border-white/5 flex justify-between items-center sticky top-0 z-10 bg-slate-900">
                                <div>
                                    <h3 className="text-xl font-bold text-white">Nouveau Véhicule</h3>
                                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-1">Enregistrement</p>
                                </div>
                                <button onClick={() => setIsModalOpen(false)} className="w-10 h-10 flex items-center justify-center rounded-xl bg-white/5 text-slate-400 hover:bg-red-500 hover:text-white transition-all border border-white/5">
                                    <span className="material-symbols-outlined text-xl">close</span>
                                </button>
                            </div>
                            {/* Body */}
                            <div className="p-6 overflow-y-auto flex-1">
                                <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
                                    {/* Single image (legacy) */}
                                    <div className="space-y-2">
                                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest pl-1 block">Photo principale</label>
                                        <div onClick={() => fileInputRef.current?.click()}
                                            className={cn('relative h-40 w-full rounded-2xl border-2 border-dashed transition-all cursor-pointer overflow-hidden group',
                                                imagePreview ? 'border-brand-green border-solid' : 'border-white/10 hover:border-brand-green bg-white/[0.02]')}>
                                            {imagePreview ? <img src={imagePreview} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" alt="" />
                                                : <div className="flex flex-col items-center justify-center h-full text-slate-600 group-hover:text-brand-green transition-all space-y-2">
                                                    <span className="material-symbols-outlined text-3xl">add_a_photo</span>
                                                    <p className="text-xs font-bold text-slate-500">Cliquez pour ajouter</p>
                                                </div>}
                                            {isUploading && <div className="absolute inset-0 flex items-center justify-center bg-black/60 backdrop-blur-sm">
                                                <div className="w-10 h-10 border-4 border-white/20 border-t-brand-green rounded-full animate-spin" />
                                            </div>}
                                            <input ref={fileInputRef} type="file" className="hidden" accept="image/*" onChange={handleImageChange} />
                                            <input type="hidden" {...register('imageUrl')} />
                                        </div>
                                    </div>

                                    {/* Multi-photo upload */}
                                    <div className="space-y-2">
                                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest pl-1 block">Photos supplémentaires (Face avant, Face arrière, Intérieur, Autres)</label>
                                        <div className="grid grid-cols-4 gap-3">
                                            {['Face avant', 'Face arrière', 'Intérieur', 'Autres'].map((lbl, i) => (
                                                <div key={lbl} className="relative">
                                                    {photoPreviews[i] ? (
                                                        <div className="relative h-24 rounded-xl overflow-hidden border border-brand-green/30 group">
                                                            <img src={photoPreviews[i]} className="w-full h-full object-cover" alt={lbl} />
                                                            <button type="button" onClick={() => removePhotoPreview(i)}
                                                                className="absolute top-1 right-1 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all">
                                                                <span className="material-symbols-outlined text-xs">close</span>
                                                            </button>
                                                            <span className="absolute bottom-0 inset-x-0 bg-black/60 text-[8px] font-bold text-white text-center py-0.5">{lbl}</span>
                                                        </div>
                                                    ) : (
                                                        <div onClick={() => photoInputRef.current?.click()}
                                                            className="h-24 rounded-xl border border-dashed border-white/10 hover:border-brand-green/30 flex flex-col items-center justify-center cursor-pointer transition-all bg-white/[0.02] group">
                                                            <span className="material-symbols-outlined text-lg text-slate-600 group-hover:text-brand-green">add_photo_alternate</span>
                                                            <span className="text-[8px] font-bold text-slate-600 mt-1">{lbl}</span>
                                                        </div>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                        <input ref={photoInputRef} type="file" className="hidden" accept="image/*" multiple onChange={handlePhotoSelection} />
                                    </div>

                                    {/* Basic fields */}
                                    <div className="grid grid-cols-2 gap-4">
                                        {[{ name: 'make' as const, label: 'Marque *', ph: 'Dacia' }, { name: 'model' as const, label: 'Modèle *', ph: 'Logan' }].map(f => (
                                            <div key={f.name} className="space-y-1.5">
                                                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest pl-1">{f.label}</label>
                                                <input {...register(f.name)} className="w-full bg-white/[0.03] border border-white/10 rounded-xl py-3 px-4 font-semibold text-white focus:border-brand-green focus:ring-4 focus:ring-brand-green/10 outline-none transition-all placeholder:text-slate-600 text-sm" placeholder={f.ph} />
                                                {errors[f.name] && <p className="text-[10px] text-red-500 pl-1">{errors[f.name]?.message}</p>}
                                            </div>
                                        ))}
                                    </div>

                                    <div className="grid grid-cols-3 gap-4">
                                        <div className="space-y-1.5">
                                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest pl-1">Année</label>
                                            <input {...register('year', { valueAsNumber: true })} type="number" className="w-full bg-white/[0.03] border border-white/10 rounded-xl py-3 px-4 font-semibold text-white focus:border-brand-green focus:ring-4 focus:ring-brand-green/10 outline-none transition-all text-sm" />
                                        </div>
                                        <div className="space-y-1.5">
                                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest pl-1">Couleur *</label>
                                            <input {...register('color')} className="w-full bg-white/[0.03] border border-white/10 rounded-xl py-3 px-4 font-semibold text-white focus:border-brand-green focus:ring-4 focus:ring-brand-green/10 outline-none transition-all placeholder:text-slate-600 text-sm" placeholder="Gris" />
                                            {errors.color && <p className="text-[10px] text-red-500 pl-1">{errors.color.message}</p>}
                                        </div>
                                        <div className="space-y-1.5">
                                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest pl-1">Places</label>
                                            <input {...register('seats', { valueAsNumber: true })} type="number" min={1} max={9} className="w-full bg-white/[0.03] border border-white/10 rounded-xl py-3 px-4 font-semibold text-white focus:border-brand-green focus:ring-4 focus:ring-brand-green/10 outline-none transition-all text-sm" />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        {[{ name: 'condition' as const, label: 'État', opts: [['new', '💎 Neuf'], ['excellent', '✨ Excellent'], ['good', '✅ Bon'], ['fair', '⚙️ Moyen']] },
                                        { name: 'vehicleType' as const, label: 'Type', opts: [['economy', 'Économique'], ['standard', 'Standard'], ['comfort', 'Confort'], ['premium', 'Premium']] }].map(f => (
                                            <div key={f.name} className="space-y-1.5">
                                                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest pl-1">{f.label}</label>
                                                <select {...register(f.name)} className="w-full bg-white/[0.03] border border-white/10 rounded-xl py-3 px-4 font-semibold text-white focus:border-brand-green outline-none transition-all appearance-none cursor-pointer text-sm">
                                                    {f.opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                                                </select>
                                            </div>
                                        ))}
                                    </div>

                                    {/* License plate */}
                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest pl-1">Plaque d'Immatriculation *</label>
                                        <input {...register('licensePlate')} className="w-full bg-slate-800 border border-white/10 rounded-2xl py-4 px-6 font-mono text-center tracking-[0.2em] uppercase font-bold text-xl text-white outline-none focus:border-brand-green focus:ring-4 focus:ring-brand-green/10 transition-all placeholder:text-white/10" placeholder="00000 000 00" />
                                        {errors.licensePlate && <p className="text-[10px] text-red-500 pl-1">{errors.licensePlate.message}</p>}
                                    </div>

                                    {/* Features */}
                                    <div className="space-y-2">
                                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest pl-1 block">Équipements</label>
                                        <div className="flex flex-wrap gap-2">
                                            <FeatureToggle icon="ac_unit" label="Climatisation" checked={wf.hasAc} onChange={(v) => setValue('hasAc', v)} />
                                            <FeatureToggle icon="wifi" label="Wi-Fi" checked={wf.hasWifi} onChange={(v) => setValue('hasWifi', v)} />
                                            <FeatureToggle icon="pets" label="Animaux OK" checked={wf.allowsPets} onChange={(v) => setValue('allowsPets', v)} />
                                            <FeatureToggle icon="smoking_rooms" label="Fumeur OK" checked={wf.allowsSmoking} onChange={(v) => setValue('allowsSmoking', v)} />
                                        </div>
                                    </div>

                                    <button type="submit" disabled={createMutation.isPending || isUploading}
                                        className="w-full py-4 bg-brand-green text-white font-bold rounded-2xl shadow-xl shadow-brand-green/25 hover:shadow-brand-green/40 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 text-sm uppercase tracking-widest flex items-center justify-center gap-3">
                                        {createMutation.isPending ? <span className="w-6 h-6 border-3 border-white/30 border-t-white rounded-full animate-spin" />
                                            : <>Ajouter le véhicule<span className="material-symbols-outlined text-lg">east</span></>}
                                    </button>
                                </form>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* ═══════════ DOCUMENTS MODAL ═════════════════════════ */}
            <AnimatePresence>
                {docModalOpen && selectedVehicle && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDocModalOpen(false)} className="absolute inset-0 bg-black/70 backdrop-blur-2xl" />
                        <motion.div initial={{ opacity: 0, scale: 0.95, y: 30 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 30 }}
                            className="relative bg-slate-900 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[85vh] border border-white/10">
                            <div className="p-6 border-b border-white/5 flex justify-between items-center">
                                <div>
                                    <h3 className="text-lg font-bold text-white">Documents de Certification</h3>
                                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-1">{selectedVehicle.make} {selectedVehicle.model}</p>
                                </div>
                                <button onClick={() => setDocModalOpen(false)} className="w-10 h-10 flex items-center justify-center rounded-xl bg-white/5 text-slate-400 hover:bg-red-500 hover:text-white transition-all">
                                    <span className="material-symbols-outlined">close</span>
                                </button>
                            </div>
                            <div className="p-6 space-y-4 overflow-y-auto flex-1">
                                {DOC_TYPES.map((dt) => {
                                    const doc = getDocStatus(dt.key)
                                    return (
                                        <div key={dt.key} className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 space-y-3">
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-3">
                                                    <span className="material-symbols-outlined text-lg text-brand-green">{dt.icon}</span>
                                                    <span className="text-sm font-bold text-white">{dt.label}</span>
                                                </div>
                                                {doc && (
                                                    <span className={cn('text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded-lg',
                                                        doc.status === 'approved' ? 'text-brand-green bg-brand-green/10'
                                                            : doc.status === 'rejected' ? 'text-red-400 bg-red-500/10'
                                                                : 'text-amber-400 bg-amber-500/10')}>
                                                        {doc.status === 'approved' ? 'Approuvé' : doc.status === 'rejected' ? 'Rejeté' : 'En attente'}
                                                    </span>
                                                )}
                                            </div>
                                            {doc?.file_name && <p className="text-[10px] text-white/30 truncate">📎 {doc.file_name}</p>}
                                            {doc?.status === 'rejected' && doc.rejection_reason && (
                                                <div className="px-3 py-2 bg-red-500/10 border border-red-500/20 rounded-xl">
                                                    <p className="text-[10px] text-red-400">Motif: {doc.rejection_reason}</p>
                                                </div>
                                            )}
                                            <label className="flex items-center justify-center gap-2 py-2.5 rounded-xl border border-dashed border-white/10 bg-white/[0.02] hover:border-brand-green/30 cursor-pointer transition-all text-xs font-bold text-slate-400 hover:text-brand-green">
                                                <span className="material-symbols-outlined text-sm">upload_file</span>
                                                {doc ? 'Remplacer' : 'Uploader'}
                                                <input type="file" className="hidden" accept="image/*,.pdf" onChange={async (e) => {
                                                    const file = e.target.files?.[0]; if (!file) return
                                                    uploadDocMutation.mutate({ vehicleId: selectedVehicle.id, documentType: dt.key, file })
                                                }} />
                                            </label>
                                        </div>
                                    )
                                })}
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </motion.div>
    )
}

/* ═══════════════════════════════════════════════════════════════ */
/*                     VEHICLE CARD COMPONENT                    */
/* ═══════════════════════════════════════════════════════════════ */
const VehicleCard: React.FC<{
    vehicle: any; index: number; isExpanded: boolean; isSelected: boolean
    onSelect: () => void; onToggleExpand: () => void; onDelete: () => void; onSetPrimary: () => void
    getPhotosForVehicle: (id: string) => any[]
}> = ({ vehicle, index, isExpanded, isSelected, onSelect, onToggleExpand, onDelete, onSetPrimary, getPhotosForVehicle }) => {
    const photos = getPhotosForVehicle(vehicle.id)
    const cond = CONDITION[vehicle.condition] || CONDITION.good
    const plate = vehicle.licensePlate || '—'

    // Merge legacy imageUrl into photos for carousel
    const allPhotos = [...photos]
    if (vehicle.imageUrl && !photos.some((p: any) => p.url === vehicle.imageUrl)) {
        allPhotos.unshift({ url: vehicle.imageUrl, label: 'main' })
    }

    return (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.08 }}
            onClick={onSelect}
            className={cn(
                'relative rounded-3xl overflow-hidden cursor-pointer transition-all duration-500 group',
                'bg-white/[0.03] backdrop-blur-xl border hover:shadow-2xl hover:shadow-brand-green/5 hover:-translate-y-0.5',
                isSelected ? 'border-brand-green/30 ring-2 ring-brand-green/10' : 'border-white/5 hover:border-white/10'
            )}>
            {/* Accent bar */}
            <div className={cn('h-1 w-full', vehicle.isVerified ? 'bg-gradient-to-r from-emerald-400 to-teal-400' : 'bg-gradient-to-r from-amber-400 to-orange-400')} />

            <div className="p-5 flex flex-col md:flex-row gap-5">
                {/* Photo Carousel */}
                <PhotoCarousel photos={allPhotos} className="w-full md:w-44 h-40 rounded-2xl flex-shrink-0 border border-white/5" />

                {/* Info */}
                <div className="flex-1 flex flex-col justify-between min-w-0 gap-3">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="min-w-0">
                            <h3 className="text-xl font-bold text-white tracking-tight truncate">{vehicle.make} <span className="font-extrabold">{vehicle.model}</span></h3>
                            <div className="flex items-center gap-2 mt-1 flex-wrap">
                                {vehicle.year && <span className="text-[10px] font-bold text-brand-green bg-brand-green/10 px-2.5 py-0.5 rounded-lg border border-brand-green/20">{vehicle.year}</span>}
                                {vehicle.color && <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{vehicle.color}</span>}
                                <span className="text-[10px] text-slate-600">·</span>
                                <span className="text-[10px] font-bold text-slate-500">{TYPE_LABEL[vehicle.vehicleType] || 'Standard'}</span>
                            </div>
                        </div>
                        <span className={cn('inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-bold border whitespace-nowrap shrink-0',
                            vehicle.isVerified ? 'bg-brand-green/10 text-brand-green border-brand-green/20' : 'bg-amber-500/10 text-amber-400 border-amber-500/20')}>
                            <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
                            {vehicle.isVerified ? 'Vérifié' : 'En attente'}
                        </span>
                    </div>

                    {/* Plate + Condition + Seats */}
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="px-3 py-1.5 bg-slate-800 rounded-xl font-mono font-bold text-white text-xs tracking-[0.15em] uppercase border border-white/10 flex items-center gap-2">
                            <span className="text-white/20 text-[9px]">DZ</span>{plate}
                        </div>
                        <span className="px-3 py-1.5 bg-white/[0.03] border border-white/5 rounded-xl text-[10px] font-bold text-slate-400">{cond.emoji} {cond.label}</span>
                        <span className="px-3 py-1.5 bg-white/[0.03] border border-white/5 rounded-xl text-[10px] font-bold text-slate-400 flex items-center gap-1">
                            <span className="material-symbols-outlined text-xs">airline_seat_recline_extra</span>{vehicle.seats || 4} places
                        </span>
                    </div>

                    {/* Actions */}
                    <div className="pt-3 border-t border-white/5 flex flex-wrap gap-2 sm:gap-3">
                        {vehicle.isPrimary ? (
                            <div className="h-10 px-4 bg-brand-green/20 text-brand-green font-bold text-[10px] uppercase tracking-widest rounded-xl flex items-center justify-center gap-2 border border-brand-green/30">
                                <span className="material-symbols-outlined text-sm">star</span>
                                Principal
                            </div>
                        ) : (
                            <button onClick={(e) => { e.stopPropagation(); onSetPrimary() }}
                                className="h-10 px-4 bg-white/[0.03] text-slate-400 font-bold text-[10px] uppercase tracking-widest rounded-xl hover:bg-white/10 hover:text-white transition-all active:scale-95 flex items-center justify-center gap-2 border border-white/5 hover:border-white/20">
                                <span className="material-symbols-outlined text-sm">star_border</span>
                                Définir principal
                            </button>
                        )}

                        <button onClick={(e) => { e.stopPropagation(); onToggleExpand() }}
                            className={cn('flex-1 h-10 text-[10px] font-bold uppercase tracking-widest rounded-xl transition-all active:scale-95 flex items-center justify-center gap-2 border',
                                isExpanded ? 'bg-brand-green/10 text-brand-green border-brand-green/20' : 'bg-white/[0.03] text-slate-400 border-white/5 hover:border-brand-green/20')}>
                            <span className="material-symbols-outlined text-sm">{isExpanded ? 'expand_less' : 'tune'}</span>
                            {isExpanded ? 'Masquer' : 'Détails'}
                        </button>
                        <button onClick={(e) => { e.stopPropagation(); onDelete() }}
                            className="w-10 h-10 flex items-center justify-center rounded-xl bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white transition-all active:scale-95 border border-red-500/20">
                            <span className="material-symbols-outlined text-lg">delete_forever</span>
                        </button>
                    </div>
                </div>
            </div>

            {/* Expanded Details */}
            <AnimatePresence>
                {isExpanded && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3 }} className="overflow-hidden">
                        <div className="px-5 pb-5 pt-2 border-t border-white/5">
                            <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">Équipements & Caractéristiques</h4>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                {[{ icon: 'ac_unit', label: 'Climatisation', active: vehicle.features?.hasAc },
                                { icon: 'wifi', label: 'Wi-Fi', active: vehicle.features?.hasWifi },
                                { icon: 'pets', label: 'Animaux', active: vehicle.features?.allowsPets },
                                { icon: 'smoking_rooms', label: 'Fumeur', active: vehicle.features?.allowsSmoking }].map((f) => (
                                    <div key={f.icon} className={cn('flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold border',
                                        f.active ? 'bg-brand-green/10 text-brand-green border-brand-green/20' : 'bg-white/[0.02] text-slate-600 border-white/5 line-through')}>
                                        <span className="material-symbols-outlined text-sm">{f.icon}</span>{f.label}
                                    </div>
                                ))}
                            </div>
                            <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
                                {[{ label: 'Type', val: TYPE_LABEL[vehicle.vehicleType] || 'Standard' },
                                { label: 'Places', val: vehicle.seats || 4 },
                                { label: 'Bagages', val: `${vehicle.luggageCapacity ?? 2} max` }].map(s => (
                                    <div key={s.label} className="bg-white/[0.03] rounded-xl px-4 py-3 border border-white/5">
                                        <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">{s.label}</p>
                                        <p className="text-sm font-bold text-white mt-0.5">{s.val}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.div>
    )
}

export default MyVehicles;
