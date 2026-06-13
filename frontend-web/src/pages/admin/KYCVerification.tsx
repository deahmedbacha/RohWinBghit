import { useState, useCallback, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminApi } from '../../services/api'
import toast from 'react-hot-toast'

/* ─── types ─────────────────────────────────────────────────── */
interface KYCUser {
    id: string
    first_name: string
    last_name: string
    phone: string
    email: string
    cin_recto_url: string | null
    cin_verso_url: string | null
    selfie_url: string | null
    verification_status: string
    created_at: string
    verification_id?: string
    face_match_score?: number | null
    liveness_score?: number | null
    antispoof_score?: number | null
    ai_score?: number | null
    document_type?: 'cin' | 'driver_license' | null
    doc_screen_score?: number | null
    doc_screen_warning?: boolean
}

/* ─── helpers ───────────────────────────────────────────────── */
/**
 * KYC documents are encrypted at rest and only readable through the
 * authenticated admin endpoint — fetch as a blob and render an object URL.
 */
const useSecureImage = (fileUrl: string | null | undefined): string => {
    const [src, setSrc] = useState('')
    useEffect(() => {
        if (!fileUrl) { setSrc(''); return }
        let objectUrl = ''
        let cancelled = false
        const filename = fileUrl.split('/').pop() || ''
        adminApi.getKYCFile(filename)
            .then((res) => {
                if (cancelled) return
                objectUrl = URL.createObjectURL(res.data)
                setSrc(objectUrl)
            })
            .catch(() => { if (!cancelled) setSrc('') })
        return () => {
            cancelled = true
            if (objectUrl) URL.revokeObjectURL(objectUrl)
        }
    }, [fileUrl])
    return src
}

const SecureImage = ({ fileUrl, alt, className }: { fileUrl: string; alt: string; className?: string }) => {
    const src = useSecureImage(fileUrl)
    if (!src) {
        return <div className={`${className ?? ''} bg-slate-100 dark:bg-slate-800/60 animate-pulse`} />
    }
    return <img src={src} alt={alt} className={className} />
}

const getInitials = (first: string, last: string) =>
    `${(first || '')[0] || ''}${(last || '')[0] || ''}`.toUpperCase()

const timeSince = (dateStr: string) => {
    const seconds = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000)
    if (seconds < 60) return 'à l\'instant'
    const minutes = Math.floor(seconds / 60)
    if (minutes < 60) return `il y a ${minutes}m`
    const hours = Math.floor(minutes / 60)
    if (hours < 24) return `il y a ${hours}h`
    const days = Math.floor(hours / 24)
    return `il y a ${days}j`
}

/* ═══════════════════════════════════════════════════════════════
   LIGHTBOX — full‑screen image viewer
   ═══════════════════════════════════════════════════════════════ */
const Lightbox = ({
    images,
    index,
    onClose,
}: {
    images: { label: string; url: string }[]
    index: number
    onClose: () => void
}) => {
    const [cur, setCur] = useState(index)
    const img = images[cur]
    if (!img) return null

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/90 backdrop-blur-xl"
            onClick={onClose}
        >
            {/* navigation */}
            {images.length > 1 && (
                <>
                    <button
                        onClick={(e) => { e.stopPropagation(); setCur((c) => (c - 1 + images.length) % images.length) }}
                        className="absolute left-4 top-1/2 -translate-y-1/2 w-12 h-12 rounded-2xl bg-white/10 hover:bg-white/20 backdrop-blur-md flex items-center justify-center text-white transition-all cursor-pointer"
                    >
                        <span className="material-symbols-outlined text-2xl">chevron_left</span>
                    </button>
                    <button
                        onClick={(e) => { e.stopPropagation(); setCur((c) => (c + 1) % images.length) }}
                        className="absolute right-4 top-1/2 -translate-y-1/2 w-12 h-12 rounded-2xl bg-white/10 hover:bg-white/20 backdrop-blur-md flex items-center justify-center text-white transition-all cursor-pointer"
                    >
                        <span className="material-symbols-outlined text-2xl">chevron_right</span>
                    </button>
                </>
            )}

            {/* close */}
            <button
                onClick={onClose}
                className="absolute top-6 right-6 w-11 h-11 rounded-2xl bg-white/10 hover:bg-white/20 backdrop-blur-md flex items-center justify-center text-white transition-all cursor-pointer"
            >
                <span className="material-symbols-outlined text-xl">close</span>
            </button>

            {/* image + label */}
            <motion.div
                key={cur}
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                className="max-w-4xl max-h-[85vh] flex flex-col items-center gap-4"
                onClick={(e) => e.stopPropagation()}
            >
                <SecureImage
                    fileUrl={img.url}
                    alt={img.label}
                    className="max-h-[78vh] max-w-full rounded-3xl object-contain shadow-2xl border border-white/10"
                />
                <div className="flex items-center gap-3">
                    <span className="text-sm font-bold text-white/70 tracking-wide uppercase">{img.label}</span>
                    <span className="text-xs text-white/40">{cur + 1} / {images.length}</span>
                </div>
            </motion.div>
        </motion.div>
    )
}

/* ═══════════════════════════════════════════════════════════════
   DOCUMENT THUMBNAIL — clickable image card
   ═══════════════════════════════════════════════════════════════ */
const DocThumb = ({
    label,
    url,
    icon,
    onClick,
}: {
    label: string
    url: string | null
    icon: string
    onClick?: () => void
}) => {
    const hasImage = !!url

    return (
        <button
            onClick={hasImage ? onClick : undefined}
            className={`group relative w-full aspect-[16/10] rounded-2xl overflow-hidden border transition-all duration-200 ${hasImage
                ? 'border-slate-200/60 dark:border-slate-700/60 hover:border-blue-400/50 dark:hover:border-blue-500/40 hover:shadow-lg hover:shadow-blue-500/5 cursor-pointer'
                : 'border-dashed border-slate-200 dark:border-slate-700/50 cursor-default'
                }`}
        >
            {hasImage ? (
                <>
                    <SecureImage
                        fileUrl={url}
                        alt={label}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    {/* overlay on hover */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-end p-3">
                        <div className="flex items-center gap-1.5">
                            <span className="material-symbols-outlined text-sm text-white/90">zoom_in</span>
                            <span className="text-[11px] font-bold text-white/90 tracking-wide">Agrandir</span>
                        </div>
                    </div>
                </>
            ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-slate-50 dark:bg-slate-800/30">
                    <span className="material-symbols-outlined text-3xl text-slate-300 dark:text-slate-600">{icon}</span>
                    <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Manquant</span>
                </div>
            )}

            {/* label chip */}
            <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/50 backdrop-blur-md">
                <span className="material-symbols-outlined text-[13px] text-white/80">{icon}</span>
                <span className="text-[10px] font-bold text-white/90 uppercase tracking-wider">{label}</span>
            </div>
        </button>
    )
}

/* ═══════════════════════════════════════════════════════════════
   SCORE BADGE — AI confidence score mini-bar
   ═══════════════════════════════════════════════════════════════ */
const ScoreBadge = ({ label, score, highlight }: { label: string; score?: number | null; highlight?: boolean }) => {
    if (score == null) return (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/40">
            <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex-1">{label}</span>
            <span className="text-[11px] font-bold text-slate-300 dark:text-slate-600">—</span>
        </div>
    )

    const pct = Math.round(score * 100)
    const color = pct >= 80 ? 'emerald' : pct >= 60 ? 'amber' : 'red'
    const barBg = { emerald: 'bg-emerald-500', amber: 'bg-amber-400', red: 'bg-red-500' }[color]
    const textColor = { emerald: 'text-emerald-600 dark:text-emerald-400', amber: 'text-amber-600 dark:text-amber-400', red: 'text-red-600 dark:text-red-400' }[color]

    return (
        <div className={`flex flex-col gap-1.5 px-3 py-2 rounded-xl ${highlight ? 'bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-100 dark:border-indigo-500/20' : 'bg-slate-50 dark:bg-slate-800/40'}`}>
            <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">{label}</span>
                <span className={`text-[11px] font-extrabold ${textColor}`}>{pct}%</span>
            </div>
            <div className="h-1 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                <div className={`h-full rounded-full ${barBg} transition-all duration-500`} style={{ width: `${pct}%` }} />
            </div>
        </div>
    )
}

/* ═══════════════════════════════════════════════════════════════
   KYC USER CARD — the main card for each user
   ═══════════════════════════════════════════════════════════════ */
const KYCCard = ({
    user,
    onApprove,
    onReject,
    isApproving,
    isRejecting,
    onImageClick,
}: {
    user: KYCUser
    onApprove: (id: string) => void
    onReject: (id: string, reason: string) => void
    isApproving: boolean
    isRejecting: boolean
    onImageClick: (images: { label: string; url: string }[], startIndex: number) => void
}) => {
    const [showRejectForm, setShowRejectForm] = useState(false)
    const [reason, setReason] = useState('')

    const docLabel = user.document_type === 'driver_license' ? 'Permis' : 'CIN'

    const images = [
        user.cin_recto_url && { label: `Recto ${docLabel}`, url: user.cin_recto_url },
        user.cin_verso_url && { label: `Verso ${docLabel}`, url: user.cin_verso_url },
        user.selfie_url && { label: 'Selfie', url: user.selfie_url },
    ].filter(Boolean) as { label: string; url: string }[]

    const docCount = [user.cin_recto_url, user.cin_verso_url, user.selfie_url].filter(Boolean).length

    return (
        <motion.div
            layout
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -8 }}
            transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
            className="bg-white dark:bg-slate-900/80 rounded-3xl border border-slate-100 dark:border-slate-800/80 shadow-[0_1px_3px_rgba(0,0,0,0.03)] dark:shadow-none overflow-hidden flex flex-col backdrop-blur-sm"
        >
            {/* ── header ───────────────────────────────────── */}
            <div className="p-5 pb-4 flex items-start gap-4">
                {/* avatar */}
                <div className="relative flex-shrink-0">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center font-bold text-lg text-white shadow-lg shadow-blue-500/20">
                        {getInitials(user.first_name, user.last_name)}
                    </div>
                    <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-lg bg-amber-400 flex items-center justify-center shadow-md">
                        <span className="material-symbols-outlined text-[12px] text-white">schedule</span>
                    </div>
                </div>

                {/* info */}
                <div className="flex-1 min-w-0">
                    <h3 className="font-extrabold text-slate-900 dark:text-white text-[15px] tracking-tight truncate">
                        {user.first_name} {user.last_name}
                    </h3>
                    <div className="flex flex-col gap-0.5 mt-1.5">
                        <div className="flex items-center gap-1.5">
                            <span className="material-symbols-outlined text-[13px] text-slate-400">mail</span>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium truncate">{user.email}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                            <span className="material-symbols-outlined text-[13px] text-slate-400">phone</span>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">{user.phone}</span>
                        </div>
                    </div>
                </div>

                {/* meta badge */}
                <div className="flex flex-col items-end gap-2 flex-shrink-0">
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-200/60 dark:border-amber-500/20">
                        <div className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                        <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">En attente</span>
                    </div>
                    <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-500/10 border border-blue-200/60 dark:border-blue-500/20">
                        <span className="material-symbols-outlined text-[12px] text-blue-500">{user.document_type === 'driver_license' ? 'directions_car' : 'badge'}</span>
                        <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">{docLabel}</span>
                    </div>
                    <span className="text-[10px] text-slate-400 font-medium">{timeSince(user.created_at)}</span>
                </div>
            </div>

            {/* ── screen-photo fraud warning ───────────────── */}
            {user.doc_screen_warning && (
                <div className="mx-5 mb-3 flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200/70 dark:border-red-500/25">
                    <span className="material-symbols-outlined text-[18px] text-red-500">screenshot_monitor</span>
                    <div className="flex-1">
                        <p className="text-[12px] font-bold text-red-600 dark:text-red-400">
                            Document possiblement photographié depuis un écran
                        </p>
                        <p className="text-[11px] text-red-500/80 dark:text-red-400/70">
                            Score de détection : {Math.round((user.doc_screen_score ?? 0) * 100)}% — vérifiez les images attentivement
                        </p>
                    </div>
                </div>
            )}

            {/* ── doc progress bar ─────────────────────────── */}
            <div className="px-5 pb-3">
                <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Documents fournis</span>
                    <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">{docCount}/3</span>
                </div>
                <div className="h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${(docCount / 3) * 100}%` }}
                        transition={{ duration: 0.8, ease: 'easeOut' }}
                        className={`h-full rounded-full ${docCount === 3 ? 'bg-emerald-500' : docCount >= 2 ? 'bg-blue-500' : 'bg-amber-400'
                            }`}
                    />
                </div>
            </div>

            {/* ── documents grid ───────────────────────────── */}
            <div className="px-5 pb-4">
                <div className="grid grid-cols-2 gap-2.5">
                    {/* recto — spans full width for first item */}
                    <DocThumb
                        label="Recto"
                        url={user.cin_recto_url}
                        icon="badge"
                        onClick={() => {
                            const idx = images.findIndex(i => i.label === 'Recto CIN')
                            if (idx >= 0) onImageClick(images, idx)
                        }}
                    />
                    <DocThumb
                        label="Verso"
                        url={user.cin_verso_url}
                        icon="flip"
                        onClick={() => {
                            const idx = images.findIndex(i => i.label === 'Verso CIN')
                            if (idx >= 0) onImageClick(images, idx)
                        }}
                    />
                </div>
                <div className="mt-2.5">
                    <DocThumb
                        label="Selfie"
                        url={user.selfie_url}
                        icon="face"
                        onClick={() => {
                            const idx = images.findIndex(i => i.label === 'Selfie')
                            if (idx >= 0) onImageClick(images, idx)
                        }}
                    />
                </div>
            </div>

            {/* ── AI scores ────────────────────────────────── */}
            {(user.face_match_score != null || user.liveness_score != null || user.antispoof_score != null || user.ai_score != null) && (
                <div className="px-5 pb-4">
                    <div className="flex items-center gap-1.5 mb-3">
                        <span className="material-symbols-outlined text-[14px] text-indigo-500">smart_toy</span>
                        <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Scores IA</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        <ScoreBadge label="Visage" score={user.face_match_score} />
                        <ScoreBadge label="Liveness" score={user.liveness_score} />
                        <ScoreBadge label="Anti-spoof" score={user.antispoof_score} />
                        <ScoreBadge label="Global" score={user.ai_score} highlight />
                    </div>
                </div>
            )}

            {/* ── actions ──────────────────────────────────── */}
            <div className="px-5 pb-5 pt-1 mt-auto">
                <AnimatePresence mode="wait">
                    {showRejectForm ? (
                        <motion.div
                            key="reject-form"
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="space-y-3"
                        >
                            <div className="flex items-center gap-2 mb-1">
                                <span className="material-symbols-outlined text-[16px] text-red-500">warning</span>
                                <span className="text-xs font-bold text-red-500">Motif du rejet</span>
                            </div>
                            <textarea
                                placeholder="Décrivez la raison du rejet..."
                                className="w-full p-3.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm font-medium text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:border-red-400 dark:focus:border-red-500/50 focus:ring-4 focus:ring-red-50 dark:focus:ring-red-500/10 outline-none transition-all resize-none h-24"
                                value={reason}
                                onChange={(e) => setReason(e.target.value)}
                                autoFocus
                            />
                            <div className="flex gap-2">
                                <button
                                    onClick={() => { setShowRejectForm(false); setReason('') }}
                                    className="flex-1 py-3 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all cursor-pointer"
                                >
                                    Annuler
                                </button>
                                <button
                                    onClick={() => {
                                        onReject(user.id, reason)
                                        setShowRejectForm(false)
                                        setReason('')
                                    }}
                                    disabled={!reason.trim() || isRejecting}
                                    className="flex-1 py-3 bg-red-500 hover:bg-red-600 text-white rounded-2xl text-xs font-bold uppercase tracking-widest transition-all shadow-lg shadow-red-500/20 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-2"
                                >
                                    {isRejecting ? (
                                        <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
                                    ) : (
                                        <span className="material-symbols-outlined text-sm">block</span>
                                    )}
                                    Confirmer
                                </button>
                            </div>
                        </motion.div>
                    ) : (
                        <motion.div
                            key="action-buttons"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="flex gap-2.5"
                        >
                            <button
                                onClick={() => setShowRejectForm(true)}
                                disabled={isApproving || isRejecting}
                                className="flex-1 py-3.5 bg-red-50 dark:bg-red-500/10 text-red-500 border border-red-100 dark:border-red-500/20 rounded-2xl text-xs font-bold uppercase tracking-widest hover:bg-red-100 dark:hover:bg-red-500/20 transition-all disabled:opacity-40 cursor-pointer flex items-center justify-center gap-2"
                            >
                                <span className="material-symbols-outlined text-[16px]">close</span>
                                Rejeter
                            </button>
                            <button
                                onClick={() => onApprove(user.id)}
                                disabled={isApproving || isRejecting || docCount === 0}
                                className="flex-[1.4] py-3.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl text-xs font-bold uppercase tracking-widest transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-2"
                            >
                                {isApproving ? (
                                    <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
                                ) : (
                                    <span className="material-symbols-outlined text-[16px]">check_circle</span>
                                )}
                                Approuver
                            </button>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </motion.div>
    )
}

/* ═══════════════════════════════════════════════════════════════
   EMPTY STATE — no pending KYC submissions
   ═══════════════════════════════════════════════════════════════ */
const EmptyState = () => (
    <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="col-span-full flex flex-col items-center justify-center py-32"
    >
        <div className="relative">
            <div className="w-24 h-24 rounded-[2rem] bg-gradient-to-br from-emerald-50 to-blue-50 dark:from-emerald-500/10 dark:to-blue-500/10 border border-emerald-100 dark:border-emerald-500/20 flex items-center justify-center mb-6 shadow-inner">
                <span className="material-symbols-outlined text-5xl text-emerald-400 dark:text-emerald-500">verified_user</span>
            </div>
            <div className="absolute -top-1 -right-1 w-8 h-8 rounded-xl bg-emerald-400 flex items-center justify-center shadow-md">
                <span className="material-symbols-outlined text-[14px] text-white">check</span>
            </div>
        </div>
        <h3 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">Tout est en ordre !</h3>
        <p className="text-sm text-slate-500 dark:text-slate-400 font-medium mt-2 text-center max-w-sm">
            Aucun dossier KYC en attente de validation. Tous les documents soumis ont été traités.
        </p>
        <div className="mt-6 flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-100 dark:border-emerald-500/20">
            <span className="material-symbols-outlined text-sm text-emerald-500">trending_up</span>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">File d'attente vide</span>
        </div>
    </motion.div>
)

/* ═══════════════════════════════════════════════════════════════
   SKELETON LOADER — loading state
   ═══════════════════════════════════════════════════════════════ */
const SkeletonCard = () => (
    <div className="bg-white dark:bg-slate-900/80 rounded-3xl border border-slate-100 dark:border-slate-800/80 overflow-hidden animate-pulse">
        <div className="p-5 flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-slate-200 dark:bg-slate-800" />
            <div className="flex-1 space-y-2">
                <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded-lg w-3/4" />
                <div className="h-3 bg-slate-100 dark:bg-slate-800/60 rounded-lg w-1/2" />
                <div className="h-3 bg-slate-100 dark:bg-slate-800/60 rounded-lg w-2/5" />
            </div>
        </div>
        <div className="px-5 pb-4 grid grid-cols-2 gap-2.5">
            <div className="aspect-[16/10] bg-slate-100 dark:bg-slate-800/40 rounded-2xl" />
            <div className="aspect-[16/10] bg-slate-100 dark:bg-slate-800/40 rounded-2xl" />
        </div>
        <div className="px-5 pb-5 flex gap-2.5">
            <div className="flex-1 h-12 bg-slate-100 dark:bg-slate-800/40 rounded-2xl" />
            <div className="flex-[1.4] h-12 bg-slate-100 dark:bg-slate-800/40 rounded-2xl" />
        </div>
    </div>
)

/* ═══════════════════════════════════════════════════════════════
   MAIN PAGE COMPONENT
   ═══════════════════════════════════════════════════════════════ */
const KYCVerification = () => {
    const queryClient = useQueryClient()
    const [lightbox, setLightbox] = useState<{ images: { label: string; url: string }[]; index: number } | null>(null)

    const { data: users, isLoading } = useQuery({
        queryKey: ['admin-kyc-pending'],
        queryFn: async () => {
            const response = await adminApi.getPendingKYC()
            return response.data.data as KYCUser[]
        },
        refetchInterval: 30_000, // auto-refresh every 30s
    })

    const approveMutation = useMutation({
        mutationFn: (id: string) => adminApi.approveKYC(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['admin-kyc-pending'] })
            toast.success('✓ KYC approuvé avec succès', {
                style: { background: '#065f46', color: '#fff', fontWeight: 700, borderRadius: '16px' },
                iconTheme: { primary: '#34d399', secondary: '#fff' },
            })
        },
        onError: () => toast.error('Échec de l\'approbation'),
    })

    const rejectMutation = useMutation({
        mutationFn: ({ id, reason }: { id: string; reason: string }) => adminApi.rejectKYC(id, reason),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['admin-kyc-pending'] })
            toast.success('Dossier KYC rejeté', {
                style: { background: '#7f1d1d', color: '#fff', fontWeight: 700, borderRadius: '16px' },
            })
        },
        onError: () => toast.error('Échec du rejet'),
    })

    const handleApprove = useCallback((id: string) => {
        approveMutation.mutate(id)
    }, [approveMutation])

    const handleReject = useCallback((id: string, reason: string) => {
        rejectMutation.mutate({ id, reason })
    }, [rejectMutation])

    const pendingCount = users?.length || 0

    return (
        <div className="space-y-8 font-sans">
            {/* ── header ─────────────────────────────────────── */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <div className="flex items-center gap-3 mb-2">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
                            <span className="material-symbols-outlined text-xl text-white">fingerprint</span>
                        </div>
                        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                            Vérification <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-500 to-indigo-500">KYC</span>
                        </h1>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-[0.2em] ml-[52px]">
                        Validation manuelle des documents d'identité
                    </p>
                </div>

                {/* counter badge */}
                <div className="flex items-center gap-3">
                    <div className={`flex items-center gap-2.5 px-4 py-2.5 rounded-2xl border transition-colors ${pendingCount > 0
                        ? 'bg-amber-50 dark:bg-amber-500/10 border-amber-200/60 dark:border-amber-500/20'
                        : 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200/60 dark:border-emerald-500/20'
                        }`}>
                        <span className={`material-symbols-outlined text-lg ${pendingCount > 0
                            ? 'text-amber-500'
                            : 'text-emerald-500'
                            }`}>
                            {pendingCount > 0 ? 'pending_actions' : 'task_alt'}
                        </span>
                        <div>
                            <span className={`text-2xl font-black ${pendingCount > 0
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                                }`}>
                                {isLoading ? '—' : pendingCount}
                            </span>
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider ml-2">
                                en attente
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* ── cards grid ──────────────────────────────────── */}
            {isLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                    {[1, 2, 3].map(i => <SkeletonCard key={i} />)}
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                    <AnimatePresence>
                        {users?.map((user) => (
                            <KYCCard
                                key={user.id}
                                user={user}
                                onApprove={handleApprove}
                                onReject={handleReject}
                                isApproving={approveMutation.isPending && approveMutation.variables === user.id}
                                isRejecting={rejectMutation.isPending && (rejectMutation.variables as any)?.id === user.id}
                                onImageClick={(images, index) => setLightbox({ images, index })}
                            />
                        ))}
                    </AnimatePresence>

                    {!isLoading && pendingCount === 0 && <EmptyState />}
                </div>
            )}

            {/* ── lightbox ────────────────────────────────────── */}
            <AnimatePresence>
                {lightbox && (
                    <Lightbox
                        images={lightbox.images}
                        index={lightbox.index}
                        onClose={() => setLightbox(null)}
                    />
                )}
            </AnimatePresence>
        </div>
    )
}

export default KYCVerification
