import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { adminApi } from '../../services/api'
import toast from 'react-hot-toast'

const resolveMediaUrl = (path: string) => {
    if (!path) return ''
    if (path.startsWith('http')) return path
    const base = (import.meta.env.VITE_API_URL || 'http://localhost:5001').replace('/api', '')
    return `${base}${path.startsWith('/') ? '' : '/'}${path}`
}

const STATUS_TABS = [
    { key: 'pending', label: 'En attente', icon: 'pending' },
    { key: 'approved', label: 'Approuvés', icon: 'check_circle' },
    { key: 'rejected', label: 'Rejetés', icon: 'cancel' },
]

const DOC_TYPE_LABEL: Record<string, string> = {
    carte_grise: 'Carte Grise',
    assurance: 'Assurance',
    controle_technique: 'Contrôle Technique',
}

const DocumentsReview = () => {
    const [activeTab, setActiveTab] = useState('pending')
    const [rejectingId, setRejectingId] = useState<string | null>(null)
    const [rejectionReason, setRejectionReason] = useState('')
    const [previewUrl, setPreviewUrl] = useState<{ url: string, type: 'image' | 'pdf' } | null>(null)
    const queryClient = useQueryClient()

    const { data: documents, isLoading } = useQuery({
        queryKey: ['admin-documents', activeTab],
        queryFn: async () => {
            const r = await adminApi.getDocuments({ status: activeTab })
            return r.data.data
        },
    })

    const reviewMutation = useMutation({
        mutationFn: ({ id, status, rejectionReason }: { id: string; status: 'approved' | 'rejected'; rejectionReason?: string }) =>
            adminApi.reviewDocument(id, { status, rejectionReason }),
        onSuccess: (_, { status }) => {
            queryClient.invalidateQueries({ queryKey: ['admin-documents'] })
            toast.success(status === 'approved' ? 'Document approuvé ✅' : 'Document rejeté ❌')
            setRejectingId(null)
            setRejectionReason('')
        },
        onError: () => toast.error('Échec de l\'action'),
    })

    const getTabColor = (key: string) => {
        switch (key) {
            case 'pending': return 'text-orange-500'
            case 'approved': return 'text-brand-green'
            case 'rejected': return 'text-red-500'
            default: return 'text-slate-400'
        }
    }

    const openPreview = (url: string) => {
        const fullUrl = resolveMediaUrl(url);
        const isPdf = fullUrl.toLowerCase().endsWith('.pdf');
        setPreviewUrl({ url: fullUrl, type: isPdf ? 'pdf' : 'image' });
    }

    return (
        <div className="space-y-8 font-sans text-slate-800 dark:text-slate-100">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                        Vérification des <span className="text-brand-green">Documents</span>
                    </h1>
                    <p className="text-[10px] text-slate-500 font-bold uppercase tracking-[0.2em] mt-2">
                        Examinez, approuvez ou rejetez les documents des conducteurs
                    </p>
                </div>
                <div className="flex items-center gap-1 bg-white dark:bg-slate-900 rounded-xl p-1 border border-slate-200 dark:border-slate-800 shadow-sm">
                    {STATUS_TABS.map(tab => (
                        <button
                            key={tab.key}
                            onClick={() => setActiveTab(tab.key)}
                            className={`flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all ${
                                activeTab === tab.key
                                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20'
                                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800'
                            }`}
                        >
                            <span className={`material-symbols-outlined text-sm ${activeTab !== tab.key ? getTabColor(tab.key) : ''}`}>{tab.icon}</span>
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Document list */}
            {isLoading ? (
                <div className="flex justify-center py-24">
                    <div className="w-10 h-10 border-3 border-blue-600/20 border-t-blue-600 rounded-full animate-spin" />
                </div>
            ) : documents?.length === 0 ? (
                <div className="text-center py-24 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
                    <div className="w-20 h-20 bg-slate-50 dark:bg-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-6 border border-slate-200 dark:border-slate-700">
                        <span className="material-symbols-outlined text-4xl text-slate-300 dark:text-slate-600">folder_off</span>
                    </div>
                    <p className="text-sm text-slate-500 font-bold">
                        Aucun document {activeTab === 'pending' ? 'en attente' : activeTab === 'approved' ? 'approuvé' : 'rejeté'}
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                    <AnimatePresence>
                        {documents?.map((doc: any, i: number) => {
                            const isImage = doc.file_url?.match(/\.(jpg|jpeg|png|webp)$/i);
                            const isPdf = doc.file_url?.match(/\.pdf$/i);
                            
                            return (
                                <motion.div
                                    key={doc.id}
                                    initial={{ opacity: 0, y: 15 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: i * 0.05 }}
                                    className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm hover:shadow-xl transition-all flex flex-col"
                                >
                                    {/* Document Header Info */}
                                    <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/10 flex justify-between items-start">
                                        <div className="flex gap-4 items-center">
                                            <div className="w-12 h-12 bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400 rounded-2xl flex items-center justify-center font-bold text-lg shadow-inner">
                                                {doc.driver_first_name?.charAt(0)}{doc.driver_last_name?.charAt(0)}
                                            </div>
                                            <div>
                                                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white leading-tight capitalize">
                                                    {doc.driver_first_name} {doc.driver_last_name}
                                                </h3>
                                                <p className="text-xs font-bold text-slate-400 mt-1 flex items-center gap-1.5">
                                                    <span className="material-symbols-outlined text-[14px]">directions_car</span>
                                                    {doc.vehicle_make} {doc.vehicle_model} {doc.vehicle_year ? `(${doc.vehicle_year})` : ''}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <span className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider border ${
                                                activeTab === 'approved' ? 'bg-green-50 text-green-700 border-green-200 dark:bg-green-900/20 dark:border-green-800' :
                                                activeTab === 'rejected' ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-900/20 dark:border-red-800' :
                                                'bg-orange-50 text-orange-600 border-orange-200 dark:bg-orange-900/20 dark:border-orange-800'
                                            }`}>
                                                {doc.status}
                                            </span>
                                            <p className="text-[10px] text-slate-400 font-medium mt-2">
                                                {new Date(doc.uploaded_at).toLocaleString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                            </p>
                                        </div>
                                    </div>

                                    {/* Document Body */}
                                    <div className="p-6 flex flex-col sm:flex-row gap-6">
                                        {/* Large Thumbnail */}
                                        <div 
                                            onClick={() => openPreview(doc.file_url)}
                                            className="w-full sm:w-48 h-36 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center cursor-pointer hover:border-blue-400 group overflow-hidden relative flex-shrink-0 shadow-inner"
                                        >
                                            {isImage ? (
                                                <>
                                                    <img src={resolveMediaUrl(doc.file_url)} className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity group-hover:scale-105 duration-500" alt="Document" />
                                                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors flex items-center justify-center">
                                                        <span className="material-symbols-outlined text-white opacity-0 group-hover:opacity-100 drop-shadow-md text-3xl">zoom_in</span>
                                                    </div>
                                                </>
                                            ) : isPdf ? (
                                                <>
                                                    <div className="w-12 h-12 bg-red-100 text-red-500 rounded-xl flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
                                                        <span className="material-symbols-outlined text-3xl">picture_as_pdf</span>
                                                    </div>
                                                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Voir le PDF</p>
                                                </>
                                            ) : (
                                                <span className="material-symbols-outlined text-4xl text-slate-400 group-hover:text-blue-500 transition-colors">description</span>
                                            )}
                                        </div>

                                        {/* Meta & Actions */}
                                        <div className="flex-1 flex flex-col justify-between min-w-0">
                                            <div>
                                                <h4 className="text-xl font-black text-brand-green tracking-tight">{DOC_TYPE_LABEL[doc.type] || doc.type}</h4>
                                                <p className="text-xs text-slate-500 font-medium mt-1 truncate" title={doc.file_name}>Fichier: {doc.file_name || 'document.pdf'}</p>
                                                
                                                <div className="flex items-center gap-2 mt-4 text-xs font-bold text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 inline-flex px-3 py-1.5 rounded-lg border border-slate-100 dark:border-slate-700">
                                                    <span className="material-symbols-outlined text-[16px] text-slate-400">phone_iphone</span>
                                                    {doc.driver_phone || 'Non renseigné'}
                                                </div>
                                            </div>

                                            {/* Action Buttons */}
                                            {activeTab === 'pending' && (
                                                <div className="flex items-center gap-3 mt-6">
                                                    <button
                                                        onClick={() => reviewMutation.mutate({ id: doc.id, status: 'approved' })}
                                                        disabled={reviewMutation.isPending}
                                                        className="flex-1 flex justify-center items-center gap-2 px-4 py-3 bg-brand-green text-white text-xs font-extrabold uppercase tracking-widest rounded-xl hover:bg-brand-dark transition-all shadow-lg shadow-brand-green/20"
                                                    >
                                                        <span className="material-symbols-outlined text-[18px]">verified</span> Approuver
                                                    </button>
                                                    <button
                                                        onClick={() => setRejectingId(doc.id)}
                                                        className="flex-1 flex justify-center items-center gap-2 px-4 py-3 bg-red-50 text-red-600 border border-red-200 dark:bg-red-900/20 dark:border-red-800 dark:text-red-400 text-xs font-extrabold uppercase tracking-widest rounded-xl hover:bg-red-100 dark:hover:bg-red-900/40 transition-all"
                                                    >
                                                        <span className="material-symbols-outlined text-[18px]">cancel</span> Rejeter
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Rejection reason display */}
                                    {doc.rejection_reason && activeTab === 'rejected' && (
                                        <div className="mx-6 mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl flex items-start gap-3">
                                            <span className="material-symbols-outlined text-red-500 text-[20px]">info</span>
                                            <div>
                                                <p className="text-[10px] font-bold uppercase tracking-widest text-red-500 mb-1">Motif du rejet</p>
                                                <p className="text-sm font-medium text-red-700 dark:text-red-400">{doc.rejection_reason}</p>
                                            </div>
                                        </div>
                                    )}

                                    {/* Rejection input area */}
                                    <AnimatePresence>
                                        {rejectingId === doc.id && (
                                            <motion.div
                                                initial={{ height: 0, opacity: 0 }}
                                                animate={{ height: 'auto', opacity: 1 }}
                                                exit={{ height: 0, opacity: 0 }}
                                                className="overflow-hidden bg-slate-50 dark:bg-slate-800/30 border-t border-slate-100 dark:border-slate-800"
                                            >
                                                <div className="p-6">
                                                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-2">
                                                        Veuillez indiquer le motif du rejet :
                                                    </label>
                                                    <div className="flex items-center gap-3">
                                                        <input
                                                            value={rejectionReason}
                                                            onChange={(e) => setRejectionReason(e.target.value)}
                                                            placeholder="Ex: Image floue, document expiré..."
                                                            className="flex-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl py-3 px-4 text-sm font-bold text-slate-900 dark:text-white placeholder:text-slate-400 placeholder:font-medium focus:outline-none focus:border-red-400 focus:ring-2 focus:ring-red-100 transition-all"
                                                        />
                                                        <button
                                                            onClick={() => reviewMutation.mutate({ id: doc.id, status: 'rejected', rejectionReason: rejectionReason || undefined })}
                                                            disabled={reviewMutation.isPending || !rejectionReason.trim()}
                                                            className="px-6 py-3 bg-red-600 text-white text-xs font-bold uppercase tracking-widest rounded-xl hover:bg-red-700 transition-all shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
                                                        >
                                                            Confirmer
                                                        </button>
                                                        <button
                                                            onClick={() => { setRejectingId(null); setRejectionReason('') }}
                                                            className="px-6 py-3 bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold uppercase tracking-widest rounded-xl hover:bg-slate-300 dark:hover:bg-slate-700 transition-all"
                                                        >
                                                            Annuler
                                                        </button>
                                                    </div>
                                                </div>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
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
        </div>
    )
}

export default DocumentsReview
