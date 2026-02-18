import { useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { vehiclesApi } from '../../services/api'
import toast from 'react-hot-toast'
import { cn } from '@/utils/cn'

const vehicleSchema = z.object({
    make: z.string().min(2, 'La marque est requise'),
    model: z.string().min(1, 'Le modèle est requis'),
    year: z.number().min(1900).max(new Date().getFullYear() + 1),
    color: z.string().min(2, 'La couleur est requise'),
    license_plate_encrypted: z.string().min(4, 'La plaque d\'immatriculation est requise'),
    condition: z.enum(['new', 'excellent', 'good', 'fair']),
    image_url: z.string().optional(),
})

type VehicleFormData = z.infer<typeof vehicleSchema>

const MyVehicles = () => {
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [imagePreview, setImagePreview] = useState<string | null>(null)
    const [isUploading, setIsUploading] = useState(false)
    const fileInputRef = useRef<HTMLInputElement>(null)
    const queryClient = useQueryClient()

    const { data: vehicles, isLoading } = useQuery({
        queryKey: ['my-vehicles'],
        queryFn: async () => {
            const response = await vehiclesApi.getMyVehicles()
            return response.data.data
        },
    })

    const createMutation = useMutation({
        mutationFn: (data: VehicleFormData) => vehiclesApi.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['my-vehicles'] })
            toast.success('Véhicule ajouté avec succès', { icon: '✨' })
            setIsModalOpen(false)
            reset()
            setImagePreview(null)
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.message || 'Erreur lors de l\'ajout du véhicule')
        },
    })

    const deleteMutation = useMutation({
        mutationFn: (id: string) => vehiclesApi.delete(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['my-vehicles'] })
            toast.success('Véhicule retiré de la flotte')
        },
    })

    const {
        register,
        handleSubmit,
        reset,
        setValue,
        formState: { errors }
    } = useForm<VehicleFormData>({
        resolver: zodResolver(vehicleSchema),
        defaultValues: {
            year: new Date().getFullYear(),
            condition: 'good',
        }
    })

    const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return

        const reader = new FileReader()
        reader.onloadend = () => {
            setImagePreview(reader.result as string)
        }
        reader.readAsDataURL(file)

        setIsUploading(true)
        const formData = new FormData()
        formData.append('image', file)

        try {
            const response = await vehiclesApi.uploadImage(formData)
            setValue('image_url', response.data.data.imageUrl)
            toast.success('Image prête')
        } catch (error) {
            toast.error('Échec du transfert')
            setImagePreview(null)
        } finally {
            setIsUploading(false)
        }
    }

    const onSubmit = (data: VehicleFormData) => {
        createMutation.mutate(data)
    }

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="space-y-16 pb-20"
        >
            {/* Header Area */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-10">
                <div className="space-y-4">
                    <div className="inline-flex items-center gap-2 px-4 py-2 bg-brand-green/10 text-brand-green rounded-full">
                        <span className="w-2 h-2 rounded-full bg-brand-green animate-pulse"></span>
                        <span className="text-[10px] font-black uppercase tracking-widest">Flotte Automobile</span>
                    </div>
                    <h1 className="text-5xl font-black text-slate-900 tracking-tighter">Gestion des Véhicules</h1>
                    <p className="text-xl text-slate-500 font-medium">Enregistrez et gérez vos véhicules pour proposer vos trajets.</p>
                </div>
                <button
                    onClick={() => setIsModalOpen(true)}
                    className="h-16 px-10 bg-slate-900 text-white rounded-[1.5rem] text-xs font-black uppercase tracking-widest shadow-2xl hover:bg-brand-green transition-all duration-500 flex items-center gap-4 group"
                >
                    <span className="material-symbols-outlined text-xl group-hover:rotate-90 transition-transform">add</span>
                    Ajouter un véhicule
                </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-16">
                {/* Left Column: List */}
                <div className="lg:col-span-7 space-y-10">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <div className="w-[3px] h-8 bg-brand-green rounded-full"></div>
                            <h2 className="text-sm font-black text-slate-900 uppercase tracking-[0.3em]">Liste de vos véhicules</h2>
                        </div>
                        <span className="px-4 py-1.5 bg-slate-100 rounded-full text-[10px] font-black text-slate-400 uppercase tracking-widest">
                            {vehicles?.length || 0} Unités
                        </span>
                    </div>

                    {isLoading ? (
                        <div className="py-32 flex flex-col items-center gap-8 bg-white/40 backdrop-blur-2xl rounded-[3rem] border border-white shadow-2xl">
                            <div className="w-16 h-16 border-[6px] border-brand-green/10 border-t-brand-green rounded-full animate-spin"></div>
                            <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.4em]">Chargement des données...</p>
                        </div>
                    ) : vehicles?.length === 0 ? (
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            className="bg-white/70 backdrop-blur-3xl rounded-[3rem] p-20 text-center border border-white shadow-2xl group relative overflow-hidden"
                        >
                            <div className="absolute inset-0 opacity-[0.03] zellige-pattern pointer-events-none transition-transform duration-1000 group-hover:scale-110"></div>
                            <div className="w-32 h-32 bg-slate-100 text-slate-200 rounded-[2.5rem] flex items-center justify-center mx-auto mb-10 shadow-inner group-hover:rotate-6 transition-transform">
                                <span className="material-symbols-outlined text-6xl">directions_car</span>
                            </div>
                            <h3 className="text-3xl font-black text-slate-900 mb-4 tracking-tighter uppercase">Garage Vide</h3>
                            <p className="text-lg text-slate-500 font-medium mb-12 max-w-sm mx-auto leading-relaxed">
                                Votre flotte est actuellement inactive. Ajoutez un véhicule pour débloquer la publication de trajets.
                            </p>
                            <button
                                onClick={() => setIsModalOpen(true)}
                                className="h-16 px-12 bg-brand-green text-white rounded-[1.25rem] font-black text-[10px] uppercase tracking-[0.3em] shadow-2xl shadow-brand-green/20 hover:scale-105 transition-all"
                            >
                                Commencer maintenant
                            </button>
                        </motion.div>
                    ) : (
                        <div className="grid grid-cols-1 gap-8">
                            <AnimatePresence>
                                {vehicles?.map((vehicle: any, index: number) => (
                                    <motion.div
                                        key={vehicle.id}
                                        initial={{ opacity: 0, y: 30 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: index * 0.1 }}
                                        className="bg-white/70 backdrop-blur-3xl rounded-[3rem] p-10 shadow-2xl border border-white hover:shadow-brand-green/5 transition-all duration-500 group relative flex flex-col md:flex-row gap-10 items-center md:items-start"
                                    >
                                        <div className="w-48 h-48 rounded-[2rem] overflow-hidden bg-slate-950 flex-shrink-0 relative border border-slate-100 shadow-2xl group-hover:-translate-y-2 transition-transform duration-700">
                                            {vehicle.image_url ? (
                                                <img
                                                    src={`${import.meta.env.VITE_API_URL || 'http://localhost:5001'}${vehicle.image_url}`}
                                                    className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-all duration-700 group-hover:scale-110"
                                                    alt="Véhicule"
                                                />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-white/5">
                                                    <span className="material-symbols-outlined text-8xl">directions_car</span>
                                                </div>
                                            )}
                                            {!vehicle.is_verified && (
                                                <div className="absolute top-4 right-4 bg-amber-500 text-white p-2 rounded-xl shadow-2xl">
                                                    <span className="material-symbols-outlined text-lg font-black">sync_problem</span>
                                                </div>
                                            )}
                                            <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-slate-950 to-transparent"></div>
                                        </div>

                                        <div className="flex-1 space-y-8 w-full">
                                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6">
                                                <div className="space-y-2 text-center sm:text-left">
                                                    <h3 className="text-3xl font-black text-slate-900 tracking-tighter leading-none">{vehicle.make} {vehicle.model}</h3>
                                                    <div className="flex items-center justify-center sm:justify-start gap-3">
                                                        <span className="text-[10px] font-black uppercase tracking-[0.2em] text-brand-green bg-brand-green/5 px-3 py-1 rounded-lg">{vehicle.year}</span>
                                                        <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">{vehicle.color}</span>
                                                    </div>
                                                </div>
                                                <div className={cn(
                                                    "inline-flex items-center gap-3 px-5 py-2.5 rounded-[1.25rem] text-[10px] font-black uppercase tracking-widest border transition-all shadow-sm mx-auto sm:mx-0",
                                                    vehicle.is_verified
                                                        ? 'bg-emerald-50 text-emerald-600 border-emerald-100'
                                                        : 'bg-amber-50 text-amber-600 border-amber-100'
                                                )}>
                                                    <span className="w-2 h-2 rounded-full bg-current animate-pulse"></span>
                                                    {vehicle.is_verified ? 'Vérifié' : 'Examen en cours'}
                                                </div>
                                            </div>

                                            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4">
                                                <div className="px-6 py-3 bg-slate-950 rounded-2xl font-mono font-black text-white border border-slate-800 text-lg tracking-[0.3em] uppercase shadow-2xl shadow-slate-200 flex items-center gap-4">
                                                    <span className="text-white/20 text-[10px]">DZ</span>
                                                    {vehicle.license_plate_encrypted}
                                                </div>
                                                <div className="px-5 py-3 bg-white border border-slate-100 rounded-2xl text-[10px] font-black text-slate-500 uppercase tracking-widest shadow-sm">
                                                    {vehicle.condition === 'new' ? '💎 État Neuf' : vehicle.condition === 'excellent' ? '✨ Excellent' : '✅ Bon état'}
                                                </div>
                                            </div>

                                            <div className="pt-8 border-t border-slate-50 flex gap-4">
                                                <button className="flex-1 h-14 bg-slate-50 hover:bg-slate-900 hover:text-white text-slate-500 text-[10px] font-black uppercase tracking-widest rounded-2xl transition-all active:scale-95 flex items-center justify-center gap-3">
                                                    <span className="material-symbols-outlined text-lg">tune</span>
                                                    Détails techniques
                                                </button>
                                                <button
                                                    onClick={() => {
                                                        if (window.confirm('Retirer ce véhicule de votre compte ?')) deleteMutation.mutate(vehicle.id)
                                                    }}
                                                    className="w-14 h-14 flex items-center justify-center rounded-2xl bg-red-50 text-red-500 hover:bg-red-500 hover:text-white transition-all active:scale-95 border border-red-50"
                                                >
                                                    <span className="material-symbols-outlined text-xl font-black">delete_forever</span>
                                                </button>
                                            </div>
                                        </div>
                                    </motion.div>
                                ))}
                            </AnimatePresence>
                        </div>
                    )}
                </div>

                {/* Right Column: Docs & Trust */}
                <div className="lg:col-span-5 space-y-12">
                    {/* Security Card */}
                    <div className="bg-slate-950 rounded-[3rem] p-12 text-white relative overflow-hidden shadow-2xl">
                        <div className="absolute top-0 right-0 w-80 h-80 bg-brand-green/20 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/2"></div>
                        <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-white/5 rounded-full blur-3xl"></div>

                        <div className="relative z-10 space-y-10">
                            <div className="space-y-4">
                                <div className="w-16 h-16 bg-white/10 rounded-[1.5rem] border border-white/10 backdrop-blur-3xl flex items-center justify-center text-brand-green shadow-2xl">
                                    <span className="material-symbols-outlined text-3xl font-black">gpp_good</span>
                                </div>
                                <h3 className="text-3xl font-black tracking-tighter leading-tight">Centre de <br /><span className="text-brand-green">Certifications</span></h3>
                            </div>

                            <div className="space-y-6">
                                {[
                                    { label: 'Carte Grise', status: 'Certifié', icon: 'description', color: 'text-brand-green' },
                                    { label: 'Contrôle Technique', status: 'Certifié', icon: 'fact_check', color: 'text-brand-green' },
                                    { label: 'Assurance Trip', status: 'À renouveler', icon: 'verified_user', color: 'text-amber-400' }
                                ].map((doc, i) => (
                                    <div key={i} className="flex items-center justify-between p-5 rounded-[1.5rem] bg-white/5 border border-white/10 hover:bg-white/10 transition-all group">
                                        <div className="flex items-center gap-4">
                                            <div className={cn("w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center group-hover:scale-110 transition-transform", doc.color)}>
                                                <span className="material-symbols-outlined text-xl">{doc.icon}</span>
                                            </div>
                                            <span className="text-xs font-bold tracking-widest uppercase opacity-60">{doc.label}</span>
                                        </div>
                                        <div className={cn("px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest bg-white/5", doc.color)}>
                                            {doc.status}
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <button className="w-full h-16 rounded-[1.25rem] bg-brand-green text-white text-[10px] font-black uppercase tracking-[0.3em] shadow-2xl shadow-brand-green/30 hover:scale-[1.02] active:scale-95 transition-all">
                                Mettre à jour les scans
                            </button>
                        </div>
                    </div>

                    <div className="bg-white/70 backdrop-blur-3xl rounded-[3rem] p-12 border border-white shadow-2xl space-y-10 relative overflow-hidden group">
                        <div className="absolute inset-0 opacity-[0.02] zellige-pattern pointer-events-none"></div>
                        <div className="flex gap-6 items-start relative z-10">
                            <div className="w-16 h-16 bg-brand-green/10 text-brand-green rounded-[1.5rem] flex items-center justify-center flex-shrink-0 animate-bounce">
                                <span className="material-symbols-outlined text-3xl font-black">stars</span>
                            </div>
                            <div className="space-y-2">
                                <h4 className="text-xl font-black text-slate-900 tracking-tight">Standard Premium</h4>
                                <p className="text-sm text-slate-500 font-medium leading-relaxed">
                                    Les conducteurs avec des véhicules dont l'année est <span className="text-brand-green font-black">{'>'} 2018</span> reçoivent en moyenne <span className="text-slate-900 font-black">2.5x</span> plus de demandes de réservation.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <AnimatePresence>
                {isModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-6 sm:p-12">
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsModalOpen(false)} className="absolute inset-0 bg-slate-950/80 backdrop-blur-2xl" />
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: 40 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 40 }}
                            className="relative bg-white rounded-[4rem] w-full max-w-2xl shadow-[0_50px_100px_-20px_rgba(0,0,0,0.5)] overflow-hidden flex flex-col max-h-[90vh]"
                        >
                            {/* Modal Header */}
                            <div className="p-10 border-b border-slate-50 flex justify-between items-center bg-white sticky top-0 z-10">
                                <div>
                                    <h3 className="text-4xl font-black text-slate-900 tracking-tighter">Nouveau Vaisseau</h3>
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] mt-2">Enregistrement Flotte RohWin</p>
                                </div>
                                <button onClick={() => setIsModalOpen(false)} className="w-14 h-14 flex items-center justify-center rounded-[1.25rem] bg-slate-100 text-slate-400 hover:bg-slate-950 hover:text-white transition-all duration-500 group">
                                    <span className="material-symbols-outlined text-2xl font-black group-hover:rotate-180 transition-transform">close</span>
                                </button>
                            </div>

                            {/* Modal Content */}
                            <div className="p-10 overflow-y-auto custom-scrollbar flex-1 pb-20">
                                <form onSubmit={handleSubmit(onSubmit)} className="space-y-12">
                                    {/* Image Upload */}
                                    <div className="space-y-4">
                                        <label className="text-[11px] font-black text-slate-400 uppercase tracking-[0.3em] pl-6 block">Portrait du véhicule</label>
                                        <div
                                            onClick={() => fileInputRef.current?.click()}
                                            className={cn(
                                                "relative h-72 w-full rounded-[3rem] border-4 border-dashed transition-all cursor-pointer overflow-hidden group bg-slate-50/50",
                                                imagePreview ? 'border-brand-green border-solid' : 'border-slate-100 hover:border-brand-green hover:bg-brand-green/5'
                                            )}
                                        >
                                            {imagePreview ? (
                                                <img src={imagePreview} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-[2s]" alt="Preview" />
                                            ) : (
                                                <div className="flex flex-col items-center justify-center h-full text-slate-300 group-hover:text-brand-green transition-all p-12 text-center space-y-4">
                                                    <div className="w-20 h-20 rounded-[2rem] bg-white flex items-center justify-center shadow-xl group-hover:scale-110 group-hover:rotate-6 transition-all">
                                                        <span className="material-symbols-outlined text-4xl">add_a_photo</span>
                                                    </div>
                                                    <div>
                                                        <p className="text-xl font-black text-slate-900 mb-1">Télécharger une photo</p>
                                                        <p className="text-[10px] font-black uppercase tracking-widest opacity-40 italic">La première impression est cruciale</p>
                                                    </div>
                                                </div>
                                            )}
                                            {isUploading && (
                                                <div className="absolute inset-0 flex items-center justify-center bg-slate-950/80 backdrop-blur-md">
                                                    <div className="w-14 h-14 border-[6px] border-white/10 border-t-brand-green rounded-full animate-spin"></div>
                                                </div>
                                            )}
                                            <input ref={fileInputRef} type="file" className="hidden" accept="image/*" onChange={handleImageChange} />
                                        </div>
                                    </div>

                                    {/* Fields Group */}
                                    <div className="space-y-10">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                            <div className="space-y-3">
                                                <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest pl-4 block">Marque Constructeur</label>
                                                <input {...register('make')} className="w-full bg-slate-50 border border-slate-100 rounded-2xl py-5 px-8 font-black text-slate-900 focus:bg-white focus:border-brand-green outline-none transition-all placeholder:text-slate-300 text-base" placeholder="ex: Volkswagen" />
                                            </div>
                                            <div className="space-y-3">
                                                <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest pl-4 block">Modèle Précis</label>
                                                <input {...register('model')} className="w-full bg-slate-50 border border-slate-100 rounded-2xl py-5 px-8 font-black text-slate-900 focus:bg-white focus:border-brand-green outline-none transition-all placeholder:text-slate-300 text-base" placeholder="ex: Golf 8" />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 md:grid-cols-3 gap-8">
                                            <div className="space-y-3">
                                                <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest pl-4 block">Millésime</label>
                                                <input {...register('year', { valueAsNumber: true })} type="number" className="w-full bg-slate-50 border border-slate-100 rounded-2xl py-5 px-8 font-black text-slate-900 focus:bg-white focus:border-brand-green outline-none transition-all" />
                                            </div>
                                            <div className="space-y-3">
                                                <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest pl-4 block">Peinture</label>
                                                <input {...register('color')} className="w-full bg-slate-50 border border-slate-100 rounded-2xl py-5 px-8 font-black text-slate-900 focus:bg-white focus:border-brand-green outline-none transition-all" placeholder="Noir Nacre" />
                                            </div>
                                            <div className="space-y-3 col-span-2 md:col-span-1">
                                                <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest pl-4 block">État Général</label>
                                                <select {...register('condition')} className="w-full bg-slate-50 border border-slate-100 rounded-2xl py-5 px-8 font-black text-slate-900 focus:bg-white focus:border-brand-green outline-none transition-all appearance-none cursor-pointer">
                                                    <option value="new">💎 Neuf</option>
                                                    <option value="excellent">✨ Excellent</option>
                                                    <option value="good">✅ Bon</option>
                                                    <option value="fair">🚜 Moyen</option>
                                                </select>
                                            </div>
                                        </div>

                                        <div className="space-y-4">
                                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest pl-4 block">Plaque d'Immatriculation</label>
                                            <div className="relative group/plate">
                                                <div className="absolute inset-x-0 bottom-0 h-1 bg-brand-green scale-x-0 group-focus-within/plate:scale-x-100 transition-transform duration-700 rounded-full"></div>
                                                <input {...register('license_plate_encrypted')} className="w-full bg-slate-950 border border-slate-900 rounded-[2rem] py-8 px-10 focus:ring-0 font-mono text-center tracking-[0.5em] uppercase font-black text-4xl text-white outline-none transition-all placeholder:text-white/5 shadow-2xl" placeholder="00000 000 00" />
                                                <div className="absolute left-6 top-1/2 -translate-y-1/2 flex flex-col items-center gap-1 opacity-20 group-focus-within/plate:opacity-100 transition-opacity">
                                                    <div className="w-6 h-4 bg-blue-700 rounded-sm"></div>
                                                    <span className="text-[8px] font-black text-white tracking-widest">DZ</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <button
                                        type="submit"
                                        disabled={createMutation.isPending || isUploading}
                                        className="w-full h-20 bg-brand-green text-white font-black rounded-[2rem] shadow-[0_25px_50px_-12px_rgba(0,166,81,0.5)] hover:scale-[1.02] active:scale-[0.98] transition-all duration-500 disabled:opacity-50 text-xs uppercase tracking-[0.4em] flex items-center justify-center gap-4 group/submit"
                                    >
                                        {createMutation.isPending ? (
                                            <span className="w-8 h-8 border-4 border-white/30 border-t-white rounded-full animate-spin"></span>
                                        ) : (
                                            <>
                                                Valider l'inscription
                                                <span className="material-symbols-outlined text-2xl group-hover/submit:translate-x-2 transition-transform">east</span>
                                            </>
                                        )}
                                    </button>
                                </form>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </motion.div>
    )
}

export default MyVehicles;
