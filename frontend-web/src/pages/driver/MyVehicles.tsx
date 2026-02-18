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
            toast.success('Véhicule ajouté avec succès')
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
            toast.success('Véhicule supprimé')
        },
    })

    const {
        register,
        handleSubmit,
        reset,
        setValue,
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
            toast.success('Image téléchargée')
        } catch (error) {
            toast.error('Échec du téléchargement de l\'image')
            setImagePreview(null)
        } finally {
            setIsUploading(false)
        }
    }

    const onSubmit = (data: VehicleFormData) => {
        createMutation.mutate(data)
    }

    return (
        <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-700">
            {/* Header Area */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
                <div>
                    <h1 className="text-4xl font-black text-slate-900 tracking-tight mb-2">Gestion des Véhicules</h1>
                    <p className="text-slate-500 font-medium">Gérez votre flotte et assurez votre conformité.</p>
                </div>
                <button
                    onClick={() => setIsModalOpen(true)}
                    className="bg-brand-green text-white px-8 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-brand-green/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center gap-3"
                >
                    <span className="material-symbols-outlined text-sm font-black">add</span>
                    Nouveau véhicule
                </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
                {/* Left Column: List */}
                <div className="lg:col-span-7 space-y-8">
                    <div className="flex items-center gap-4 mb-2">
                        <div className="w-10 h-10 rounded-xl bg-green-50 text-brand-green flex items-center justify-center">
                            <span className="material-symbols-outlined font-black">directions_car</span>
                        </div>
                        <h2 className="text-xl font-black text-slate-900 uppercase tracking-widest text-xs">Véhicules Actifs</h2>
                    </div>

                    {isLoading ? (
                        <div className="py-20 flex flex-col items-center gap-6 bg-white/50 backdrop-blur-md rounded-[2.5rem] border border-slate-100 shadow-soft">
                            <div className="w-12 h-12 border-4 border-brand-green/10 border-t-brand-green rounded-full animate-spin"></div>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Récupération des données...</p>
                        </div>
                    ) : vehicles?.length === 0 ? (
                        <div className="bg-white rounded-[3rem] p-16 text-center border border-slate-100 shadow-soft group relative overflow-hidden">
                            <div className="absolute inset-0 opacity-[0.03] zellige-pattern pointer-events-none transition-transform duration-1000 group-hover:scale-110"></div>
                            <div className="w-24 h-24 bg-slate-50 rounded-[2.5rem] flex items-center justify-center mx-auto mb-8 border border-slate-100 shadow-sm transition-transform group-hover:rotate-6">
                                <span className="material-symbols-outlined text-slate-200 text-5xl">directions_car</span>
                            </div>
                            <h3 className="text-2xl font-black text-slate-900 mb-3 tracking-tight">AUCUN VÉHICULE ENREGISTRÉ</h3>
                            <p className="text-slate-500 font-medium mb-10 max-w-sm mx-auto leading-relaxed">
                                Ajoutez votre premier véhicule pour commencer à proposer des trajets.
                            </p>
                            <button
                                onClick={() => setIsModalOpen(true)}
                                className="text-brand-green font-black text-[10px] uppercase tracking-widest bg-green-50 px-8 py-3 rounded-xl border border-green-100 hover:bg-brand-green hover:text-white transition-all shadow-sm"
                            >
                                Commencer l'ajout
                            </button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-6">
                            {vehicles?.map((vehicle: any) => (
                                <div key={vehicle.id} className="bg-white rounded-[2.5rem] p-8 shadow-soft border border-slate-100 hover:shadow-2xl hover:-translate-y-1 transition-all duration-500 group relative overflow-hidden">
                                    <div className="flex flex-col sm:flex-row gap-8 items-center sm:items-start text-center sm:text-left">
                                        <div className="w-40 h-40 rounded-3xl overflow-hidden bg-slate-50 flex-shrink-0 relative border border-slate-100 group-hover:shadow-xl transition-all duration-500">
                                            {vehicle.image_url ? (
                                                <img
                                                    src={`${import.meta.env.VITE_API_URL || 'http://localhost:5001'}${vehicle.image_url}`}
                                                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                                                    alt="Véhicule"
                                                />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-slate-100">
                                                    <span className="material-symbols-outlined text-6xl">directions_car</span>
                                                </div>
                                            )}
                                            {!vehicle.is_verified && (
                                                <div className="absolute top-2 right-2 bg-amber-500 text-white p-1 rounded-lg">
                                                    <span className="material-symbols-outlined text-sm font-black">warning</span>
                                                </div>
                                            )}
                                        </div>

                                        <div className="flex-1 space-y-4">
                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                                <div>
                                                    <h3 className="text-2xl font-black text-slate-900 tracking-tight leading-none mb-2">{vehicle.make} {vehicle.model}</h3>
                                                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">
                                                        {vehicle.year} <span className="mx-2 text-slate-200">/</span> {vehicle.color}
                                                    </p>
                                                </div>
                                                <span className={cn(
                                                    "inline-flex items-center gap-2 px-4 py-2 rounded-2xl text-[10px] font-black uppercase tracking-widest border self-start sm:self-center transition-all",
                                                    vehicle.is_verified
                                                        ? 'bg-green-50 text-brand-green border-green-100'
                                                        : 'bg-amber-50 text-amber-600 border-amber-100'
                                                )}>
                                                    <span className="material-symbols-outlined text-sm font-black">
                                                        {vehicle.is_verified ? 'verified_user' : 'pending'}
                                                    </span>
                                                    {vehicle.is_verified ? 'Vérifié' : 'En attente'}
                                                </span>
                                            </div>

                                            <div className="flex items-center gap-3">
                                                <div className="px-4 py-2 bg-slate-900 rounded-xl font-mono font-black text-white border border-slate-800 text-sm tracking-[0.2em] uppercase shadow-lg shadow-slate-200">
                                                    {vehicle.license_plate_encrypted}
                                                </div>
                                                <div className="px-3 py-2 bg-slate-50 rounded-xl text-[10px] font-black text-slate-400 uppercase tracking-widest border border-slate-100">
                                                    {vehicle.condition === 'new' ? 'Neuve' : vehicle.condition === 'excellent' ? 'Excellent' : 'Bon état'}
                                                </div>
                                            </div>

                                            <div className="pt-6 mt-6 border-t border-slate-50 flex gap-4">
                                                <button className="flex-1 bg-slate-50 hover:bg-brand-green hover:text-white text-slate-400 text-[10px] font-black uppercase tracking-widest py-3 rounded-xl transition-all active:scale-95 shadow-sm">
                                                    Configuration
                                                </button>
                                                <button
                                                    onClick={() => {
                                                        if (window.confirm('Voulez-vous vraiment supprimer ce véhicule ?')) deleteMutation.mutate(vehicle.id)
                                                    }}
                                                    className="w-12 h-12 flex items-center justify-center rounded-xl bg-red-50 text-red-500 hover:bg-red-500 hover:text-white transition-all active:scale-95 border border-red-50 shadow-sm"
                                                >
                                                    <span className="material-symbols-outlined text-lg font-black">delete</span>
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Right Column: Tips & Status */}
                <div className="lg:col-span-5 space-y-10">
                    {/* Status Card */}
                    <div className="bg-slate-900 rounded-[3rem] p-10 text-white relative overflow-hidden shadow-2xl shadow-slate-200">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-brand-green/10 blur-[100px] -translate-y-1/2 translate-x-1/2"></div>
                        <div className="relative z-10 space-y-8">
                            <div>
                                <h3 className="text-xl font-black uppercase tracking-widest mb-2 text-white/40 text-xs">Vérification Documents</h3>
                                <h2 className="text-3xl font-black tracking-tight leading-snug">Renforcez votre<br /><span className="text-brand-green">Crédibilité</span></h2>
                            </div>

                            <div className="space-y-6">
                                {[
                                    { label: 'Carte Grise', status: 'Approuvé', icon: 'description' },
                                    { label: 'Assurance', status: 'Approuvé', icon: 'verified_user' },
                                    { label: 'Permis de Conduire', status: 'Incomplet', icon: 'badge' }
                                ].map((doc, i) => (
                                    <div key={i} className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors group">
                                        <div className="flex items-center gap-4">
                                            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-brand-green group-hover:scale-110 transition-transform">
                                                <span className="material-symbols-outlined font-black">{doc.icon}</span>
                                            </div>
                                            <span className="text-sm font-black tracking-tight">{doc.label}</span>
                                        </div>
                                        <span className={cn(
                                            "text-[9px] font-black uppercase tracking-widest px-3 py-1 rounded-lg",
                                            doc.status === 'Approuvé' ? "bg-brand-green/20 text-brand-green" : "bg-white/10 text-white/50"
                                        )}>
                                            {doc.status}
                                        </span>
                                    </div>
                                ))}
                            </div>

                            <button className="w-full py-5 rounded-2xl bg-brand-green text-white text-[10px] font-black uppercase tracking-widest shadow-xl shadow-brand-green/20 hover:scale-[1.02] active:scale-95 transition-all">
                                Mettre à jour les documents
                            </button>
                        </div>
                    </div>

                    {/* Trust Banner */}
                    <div className="bg-white rounded-[3rem] p-10 border border-slate-100 shadow-soft space-y-8">
                        <div className="flex gap-6 items-start">
                            <div className="w-12 h-12 bg-green-50 rounded-2xl flex items-center justify-center text-brand-green flex-shrink-0">
                                <span className="material-symbols-outlined font-black">verified</span>
                            </div>
                            <div>
                                <h4 className="text-lg font-black text-slate-900 mb-2">3x Plus de Réservations</h4>
                                <p className="text-sm text-slate-500 font-medium leading-relaxed">
                                    Les passagers choisissent en priorité les conducteurs dont les véhicules sont vérifiés par RohWin.
                                </p>
                            </div>
                        </div>
                        <div className="p-6 bg-slate-50 rounded-3xl border border-slate-100 flex items-center gap-4 group">
                            <img src="https://ui-avatars.com/api/?name=Support&background=00A651&color=fff" className="w-10 h-10 rounded-full group-hover:scale-105 transition-transform" alt="Support" />
                            <div>
                                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Besoin d'aide ?</p>
                                <p className="text-sm font-bold text-slate-900">Contacter l'équipe support</p>
                            </div>
                            <span className="material-symbols-outlined ml-auto text-slate-300 group-hover:translate-x-1 transition-transform">chevron_right</span>
                        </div>
                    </div>
                </div>
            </div>

            <AnimatePresence>
                {isModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-6 sm:p-12">
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsModalOpen(false)} className="absolute inset-0 bg-slate-900/60 backdrop-blur-xl" />
                        <motion.div initial={{ opacity: 0, scale: 0.95, y: 40 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 40 }} className="relative bg-white rounded-[3rem] w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]" >
                            {/* Modal Header */}
                            <div className="p-8 sm:p-10 border-b border-slate-50 flex justify-between items-center bg-white sticky top-0 z-10">
                                <div>
                                    <h3 className="text-3xl font-black text-slate-900 tracking-tighter">Nouveau Véhicule</h3>
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Étape 1 sur 2 : Informations Générales</p>
                                </div>
                                <button onClick={() => setIsModalOpen(false)} className="w-12 h-12 flex items-center justify-center rounded-2xl bg-slate-50 text-slate-400 hover:bg-slate-100 hover:text-slate-900 transition-all active:scale-95 group">
                                    <span className="material-symbols-outlined font-black group-hover:rotate-90 transition-transform">close</span>
                                </button>
                            </div>

                            {/* Modal Content */}
                            <div className="p-8 sm:p-10 overflow-y-auto custom-scrollbar flex-1">
                                <form onSubmit={handleSubmit(onSubmit)} className="space-y-10">
                                    {/* Image Upload Area */}
                                    <div className="space-y-6">
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] pl-6 block">Photo du véhicule</label>
                                        <div onClick={() => fileInputRef.current?.click()} className={cn(
                                            "relative h-64 w-full rounded-[2.5rem] border-2 border-dashed transition-all cursor-pointer overflow-hidden group",
                                            imagePreview ? 'border-brand-green border-solid' : 'border-slate-100 hover:border-brand-green hover:bg-green-50/30'
                                        )}>
                                            {imagePreview ? (
                                                <img src={imagePreview} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" alt="Preview" />
                                            ) : (
                                                <div className="flex flex-col items-center justify-center h-full text-slate-300 group-hover:text-brand-green transition-all p-10 text-center">
                                                    <div className="w-16 h-16 rounded-3xl bg-slate-50 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                                                        <span className="material-symbols-outlined text-4xl">cloud_upload</span>
                                                    </div>
                                                    <p className="text-lg font-black text-slate-900 group-hover:text-brand-green mb-1 transition-colors">Déposer une photo ici</p>
                                                    <p className="text-[10px] font-black uppercase tracking-widest">Format JPG, PNG (Max 5Mo)</p>
                                                </div>
                                            )}
                                            {isUploading && (
                                                <div className="absolute inset-0 flex items-center justify-center bg-white/80 backdrop-blur-sm">
                                                    <div className="w-12 h-12 border-4 border-brand-green/10 border-t-brand-green rounded-full animate-spin"></div>
                                                </div>
                                            )}
                                            <input ref={fileInputRef} type="file" className="hidden" accept="image/*" onChange={handleImageChange} />
                                        </div>
                                    </div>

                                    {/* Form Fields */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] pl-4 block">Marque</label>
                                            <input {...register('make')} className="w-full bg-slate-50 border border-slate-100/50 rounded-2xl py-4 px-6 focus:ring-4 focus:ring-brand-green/10 focus:border-brand-green font-black text-slate-900 outline-none transition-all placeholder:text-slate-300" placeholder="Ex: Renault" />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] pl-4 block">Modèle</label>
                                            <input {...register('model')} className="w-full bg-slate-50 border border-slate-100/50 rounded-2xl py-4 px-6 focus:ring-4 focus:ring-brand-green/10 focus:border-brand-green font-black text-slate-900 outline-none transition-all placeholder:text-slate-300" placeholder="Ex: Symbol" />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-8">
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] pl-4 block">Année</label>
                                            <input {...register('year', { valueAsNumber: true })} type="number" className="w-full bg-slate-50 border border-slate-100/50 rounded-2xl py-4 px-6 focus:ring-4 focus:ring-brand-green/10 focus:border-brand-green font-black text-slate-900 outline-none transition-all" defaultValue={new Date().getFullYear()} />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] pl-4 block">Couleur</label>
                                            <input {...register('color')} className="w-full bg-slate-50 border border-slate-100/50 rounded-2xl py-4 px-6 focus:ring-4 focus:ring-brand-green/10 focus:border-brand-green font-black text-slate-900 outline-none transition-all" />
                                        </div>
                                        <div className="space-y-2 col-span-2 sm:col-span-1">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] pl-4 block">État</label>
                                            <select {...register('condition')} className="w-full bg-slate-50 border border-slate-100/50 rounded-2xl py-4 px-6 focus:ring-4 focus:ring-brand-green/10 focus:border-brand-green font-black text-slate-900 outline-none transition-all appearance-none cursor-pointer">
                                                <option value="new">Neuve</option>
                                                <option value="excellent">Excellent</option>
                                                <option value="good">Bon état</option>
                                                <option value="fair">Acceptable</option>
                                            </select>
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] pl-4 block">Immatriculation</label>
                                        <input {...register('license_plate_encrypted')} className="w-full bg-slate-900 border border-slate-800 rounded-2xl py-5 px-6 focus:ring-4 focus:ring-brand-green/20 focus:border-brand-green font-mono text-center tracking-[0.4em] uppercase font-black text-2xl text-white outline-none transition-all placeholder:text-white/10" placeholder="00000 000 00" />
                                    </div>

                                    <button
                                        type="submit"
                                        disabled={createMutation.isPending || isUploading}
                                        className="w-full py-6 bg-brand-green text-white font-black rounded-[1.5rem] shadow-2xl shadow-brand-green/30 hover:shadow-brand-green/50 hover:scale-[1.01] active:scale-[0.98] transition-all disabled:opacity-50 text-xs uppercase tracking-[0.3em]"
                                    >
                                        {createMutation.isPending ? 'Action en cours...' : 'Ajouter le véhicule'}
                                    </button>
                                </form>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    )
}

export default MyVehicles;
