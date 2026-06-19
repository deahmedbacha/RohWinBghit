import { useState, useMemo, useCallback, forwardRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useDrivers, useDriverMutations, DriverStatus } from '../../hooks/useDrivers'
import { resolveMediaUrl } from '../../utils/media'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import { cn } from '@/utils/cn'
import { useDebounce } from 'use-debounce'
import DriverDetailDrawer from '../../components/admin/DriverDetailDrawer'
import DriverActionMenu from '../../components/admin/DriverActionMenu'

/* ─── tiny helpers ────────────────────────────────────────────── */
const StarRating = ({ rating }: { rating: number | null }) => {
    const r = rating ?? 0
    return (
        <div className="flex items-center gap-0.5">
            {[1, 2, 3, 4, 5].map(i => (
                <span key={i} className={cn('material-symbols-outlined text-sm',
                    i <= Math.round(r) ? 'text-amber-400' : 'text-slate-700'
                )}>star</span>
            ))}
            {rating && <span className="ml-1 text-[10px] text-slate-400 font-bold">{r.toFixed(1)}</span>}
        </div>
    )
}

type SortKey = 'created_at' | 'trips' | 'rating'

const TABS: { id: DriverStatus; label: string; icon: string }[] = [
    { id: 'all', label: 'Tous', icon: 'group' },
    { id: 'pending', label: 'En attente', icon: 'schedule' },
    { id: 'verified', label: 'Vérifiés', icon: 'verified' },
    { id: 'suspended', label: 'Suspendus', icon: 'block' },
]

const SKELETON_ROWS = 6

/* ══════════════════════════════════════════════════════════════ */
export default function DriversManagement() {
    const [filter, setFilter] = useState<DriverStatus>('all')
    const [rawSearch, setRawSearch] = useState('')
    const [search] = useDebounce(rawSearch, 300)
    const [sort, setSort] = useState<SortKey>('created_at')
    const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null)
    const [page, setPage] = useState(1)
    const PER_PAGE = 12

    const { data, isLoading, isError } = useDrivers({ status: filter, search: search || undefined })
    const { verifyMutation } = useDriverMutations()

    const drivers: any[] = data?.drivers ?? []
    const counts = data?.counts ?? { total: 0, verified: 0, pending: 0, suspended: 0 }

    /* client-side sort */
    const sorted = useMemo(() => {
        const arr = [...drivers]
        switch (sort) {
            case 'trips': return arr.sort((a, b) => (b.tripCount ?? 0) - (a.tripCount ?? 0))
            case 'rating': return arr.sort((a, b) => (b.avgRating ?? 0) - (a.avgRating ?? 0))
            default: return arr.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        }
    }, [drivers, sort])

    /* pagination */
    const totalPages = Math.max(1, Math.ceil(sorted.length / PER_PAGE))
    const paginated = sorted.slice((page - 1) * PER_PAGE, page * PER_PAGE)

    const handleFilterChange = useCallback((f: DriverStatus) => {
        setFilter(f); setPage(1)
    }, [])

    const kpiCards = [
        { label: 'Total conducteurs', value: counts.total, icon: 'group', color: 'from-blue-500/20 to-blue-600/10 border-blue-500/20 text-blue-400' },
        { label: 'En attente', value: counts.pending, icon: 'schedule', color: 'from-amber-500/20 to-amber-600/10 border-amber-500/20 text-amber-400', pulse: true },
        { label: 'Vérifiés', value: counts.verified, icon: 'verified', color: 'from-emerald-500/20 to-emerald-600/10 border-emerald-500/20 text-emerald-400' },
        { label: 'Suspendus', value: counts.suspended, icon: 'block', color: 'from-red-500/20 to-red-600/10 border-red-500/20 text-red-400' },
    ]

    return (
        <div className="space-y-8">
            {/* ── PAGE HEADER ─────────────────────────────────── */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
                <div>
                    <div className="flex items-center gap-3 text-[10px] font-black text-brand-green uppercase tracking-[0.3em] mb-3">
                        <span className="w-6 h-px bg-brand-green/30" />Admin Panel
                    </div>
                    <h1 className="text-4xl font-black text-slate-900 dark:text-white tracking-tight leading-none">
                        Gestion des <span className="text-brand-green">Conducteurs</span>
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 text-sm mt-3 max-w-lg">
                        Vérification d'identité, gestion des licences et suivi des performances.
                    </p>
                </div>

                {/* Search + Sort */}
                <div className="flex items-center gap-3 flex-wrap">
                    <div className="relative">
                        <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-[18px]">search</span>
                        <input
                            type="text"
                            placeholder="Rechercher un conducteur..."
                            value={rawSearch}
                            onChange={e => { setRawSearch(e.target.value); setPage(1) }}
                            className="pl-10 pr-4 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/60 rounded-xl focus:border-brand-green/40 focus:ring-2 focus:ring-brand-green/10 outline-none w-64 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 transition-all"
                        />
                        {rawSearch && (
                            <button
                                onClick={() => setRawSearch('')}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors"
                            >
                                <span className="material-symbols-outlined text-[16px]">close</span>
                            </button>
                        )}
                    </div>
                    <select
                        value={sort}
                        onChange={e => setSort(e.target.value as SortKey)}
                        className="py-3 px-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/60 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-none focus:border-brand-green/40 transition-all appearance-none cursor-pointer"
                    >
                        <option value="created_at">Trier par date</option>
                        <option value="trips">Trier par trajets</option>
                        <option value="rating">Trier par note</option>
                    </select>
                </div>
            </div>

            {/* ── KPI CARDS ───────────────────────────────────── */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {kpiCards.map((card, i) => (
                    <motion.button
                        key={card.label}
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.06 }}
                        onClick={() => {
                            const map: Record<string, DriverStatus> = {
                                'Total conducteurs': 'all', 'En attente': 'pending',
                                'Vérifiés': 'verified', 'Suspendus': 'suspended',
                            }
                            handleFilterChange(map[card.label])
                        }}
                        whileHover={{ y: -3 }}
                        whileTap={{ scale: 0.97 }}
                        className={cn(
                            'relative bg-gradient-to-br border rounded-2xl p-5 text-left transition-all overflow-hidden group',
                            card.color
                        )}
                    >
                        <div className="flex items-start justify-between">
                            <div>
                                <p className="text-[10px] font-black uppercase tracking-widest opacity-70 mb-2">{card.label}</p>
                                <p className={cn('text-4xl font-black', isLoading ? 'animate-pulse bg-white/10 rounded-lg h-10 w-16' : '')}>
                                    {!isLoading && card.value}
                                </p>
                            </div>
                            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
                                <span className="material-symbols-outlined text-xl">{card.icon}</span>
                                {card.pulse && card.value > 0 && (
                                    <span className="absolute top-3 right-3 w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                                )}
                            </div>
                        </div>
                    </motion.button>
                ))}
            </div>

            {/* ── FILTER TABS ─────────────────────────────────── */}
            <div className="flex items-center gap-1 bg-white dark:bg-slate-900/50 rounded-2xl p-1.5 border border-slate-100 dark:border-slate-800/60 w-fit shadow-sm">
                {TABS.map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => handleFilterChange(tab.id)}
                        className={cn(
                            'flex items-center gap-2 px-4 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all relative',
                            filter === tab.id
                                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-lg'
                                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        )}
                    >
                        <span className="material-symbols-outlined text-[14px]">{tab.icon}</span>
                        {tab.label}
                        <span className={cn(
                            'text-[9px] px-1.5 py-0.5 rounded-md font-black',
                            filter === tab.id ? 'bg-white/20' : 'bg-slate-100 dark:bg-slate-800'
                        )}>
                            {tab.id === 'all' ? counts.total
                                : tab.id === 'pending' ? counts.pending
                                    : tab.id === 'verified' ? counts.verified
                                        : counts.suspended}
                        </span>
                    </button>
                ))}
            </div>

            {/* ── DRIVERS TABLE ───────────────────────────────── */}
            <div className="bg-white dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-800/60 shadow-sm overflow-hidden">
                {/* Table header */}
                <div className="hidden md:grid grid-cols-[1fr_1fr_140px_100px_80px_80px_48px] gap-4 px-6 py-3 bg-slate-50 dark:bg-slate-800/30 text-[10px] font-black uppercase tracking-widest text-slate-400 border-b border-slate-100 dark:border-slate-800/50">
                    <span>Conducteur</span>
                    <span>Contact</span>
                    <span>Statut</span>
                    <span className="text-center">Trajets</span>
                    <span className="text-center">Note</span>
                    <span>Depuis</span>
                    <span />
                </div>

                <div className="divide-y divide-slate-50 dark:divide-slate-800/50">
                    {isLoading ? (
                        [...Array(SKELETON_ROWS)].map((_, i) => (
                            <div key={i} className="hidden md:grid grid-cols-[1fr_1fr_140px_100px_80px_80px_48px] gap-4 px-6 py-4 animate-pulse">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-slate-200 dark:bg-slate-800 flex-shrink-0" />
                                    <div className="space-y-2 flex-1">
                                        <div className="h-3 bg-slate-200 dark:bg-slate-800 rounded w-3/4" />
                                        <div className="h-2.5 bg-slate-100 dark:bg-slate-700 rounded w-1/2" />
                                    </div>
                                </div>
                                <div className="flex items-center">
                                    <div className="h-3 bg-slate-200 dark:bg-slate-800 rounded w-full max-w-[160px]" />
                                </div>
                                <div className="flex items-center">
                                    <div className="h-6 bg-slate-100 dark:bg-slate-800 rounded-full w-20" />
                                </div>
                                <div className="flex items-center justify-center">
                                    <div className="h-3 bg-slate-200 dark:bg-slate-800 rounded w-8" />
                                </div>
                                <div className="flex items-center">
                                    <div className="h-3 bg-slate-200 dark:bg-slate-800 rounded w-12" />
                                </div>
                                <div className="flex items-center">
                                    <div className="h-3 bg-slate-200 dark:bg-slate-800 rounded w-14" />
                                </div>
                                <div className="flex items-center justify-end">
                                    <div className="h-9 w-9 bg-slate-100 dark:bg-slate-800 rounded-xl" />
                                </div>
                            </div>
                        ))
                    ) : isError ? (
                        <div className="py-20 text-center">
                            <span className="material-symbols-outlined text-5xl text-red-400 block mb-4">error</span>
                            <p className="text-slate-500 font-bold">Erreur lors du chargement des conducteurs.</p>
                        </div>
                    ) : paginated.length === 0 ? (
                        <motion.div
                            initial={{ opacity: 0, y: 12 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="py-24 flex flex-col items-center gap-5 text-center"
                        >
                            <div className="w-20 h-20 rounded-3xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-center border border-slate-100 dark:border-slate-700">
                                <span className="material-symbols-outlined text-4xl text-slate-300 dark:text-slate-600">person_off</span>
                            </div>
                            <div>
                                <p className="font-black text-slate-900 dark:text-white text-lg">Aucun conducteur trouvé</p>
                                <p className="text-slate-400 text-sm mt-1">
                                    {search ? `Aucun résultat pour "${search}"` : 'Aucun conducteur dans cette catégorie'}
                                </p>
                            </div>
                            {search && (
                                <button
                                    onClick={() => setRawSearch('')}
                                    className="px-5 py-2.5 bg-brand-green text-white rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-green-500 transition-all"
                                >
                                    Effacer la recherche
                                </button>
                            )}
                        </motion.div>
                    ) : (
                        <AnimatePresence mode="popLayout">
                            {paginated.map((driver, i) => (
                                <DriverRow
                                    key={driver.id}
                                    driver={driver}
                                    index={i}
                                    onViewProfile={() => setSelectedDriverId(driver.id)}
                                    onVerify={() => verifyMutation.mutate(driver.id)}
                                />
                            ))}
                        </AnimatePresence>
                    )}
                </div>

                {/* Pagination */}
                {!isLoading && totalPages > 1 && (
                    <div className="flex items-center justify-between px-6 py-4 border-t border-slate-100 dark:border-slate-800/50">
                        <p className="text-[11px] text-slate-400 font-medium">
                            {(page - 1) * PER_PAGE + 1}–{Math.min(page * PER_PAGE, sorted.length)} sur {sorted.length} conducteurs
                        </p>
                        <div className="flex items-center gap-1">
                            <PageBtn onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
                                <span className="material-symbols-outlined text-[16px]">chevron_left</span>
                            </PageBtn>
                            {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => i + 1).map(p => (
                                <PageBtn key={p} active={p === page} onClick={() => setPage(p)}>
                                    {p}
                                </PageBtn>
                            ))}
                            <PageBtn onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
                                <span className="material-symbols-outlined text-[16px]">chevron_right</span>
                            </PageBtn>
                        </div>
                    </div>
                )}
            </div>

            {/* ── DRAWER ─────────────────────────────────────── */}
            <DriverDetailDrawer
                driverId={selectedDriverId}
                onClose={() => setSelectedDriverId(null)}
            />
        </div>
    )
}

/* ─── Driver Row ───────────────────────────────────────────────── */
type DriverRowProps = {
    driver: any; index: number; onViewProfile: () => void; onVerify: () => void
}
const DriverRow = forwardRef<HTMLDivElement, DriverRowProps>(function DriverRow({ driver, index, onViewProfile, onVerify }, ref) {
    const initials = `${driver.first_name?.[0] ?? ''}${driver.last_name?.[0] ?? ''}`.toUpperCase()
    const avatarSrc = resolveMediaUrl(driver.avatar_url)

    const statusConfig = !driver.is_active
        ? { label: 'Suspendu', cls: 'bg-red-500/10 text-red-400 border-red-500/20', dot: 'bg-red-400' }
        : driver.is_verified
            ? { label: 'Vérifié', cls: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20', dot: 'bg-emerald-400' }
            : { label: 'En attente', cls: 'bg-amber-500/10 text-amber-400 border-amber-500/20', dot: 'bg-amber-400 animate-pulse' }

    return (
        <motion.div
            ref={ref}
            layout
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ delay: index * 0.03 }}
            onClick={onViewProfile}
            className="hidden md:grid grid-cols-[1fr_1fr_140px_100px_80px_80px_48px] gap-4 px-6 py-4 hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors cursor-pointer group"
        >
            {/* Avatar + Name */}
            <div className="flex items-center gap-3 min-w-0">
                <div className="relative flex-shrink-0">
                    {avatarSrc ? (
                        <img src={avatarSrc} className="w-10 h-10 rounded-xl object-cover ring-1 ring-slate-200 dark:ring-white/5" alt="" />
                    ) : (
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-brand-green/20 to-blue-600/20 flex items-center justify-center ring-1 ring-white/5">
                            <span className="text-xs font-black text-white">{initials}</span>
                        </div>
                    )}
                    {driver.is_verified && (
                        <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-brand-green rounded-full flex items-center justify-center ring-2 ring-white dark:ring-slate-900/50">
                            <span className="material-symbols-outlined text-[8px] text-white">check</span>
                        </div>
                    )}
                </div>
                <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white capitalize truncate group-hover:text-brand-green transition-colors">
                        {driver.first_name} {driver.last_name}
                    </p>
                    <p className="text-[10px] text-slate-400 font-mono mt-0.5">{driver.id?.slice(0, 8)}…</p>
                </div>
            </div>

            {/* Contact */}
            <div className="flex flex-col justify-center gap-1 min-w-0">
                <p className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5 truncate">
                    <span className="material-symbols-outlined text-[13px] text-slate-400 flex-shrink-0">mail</span>
                    {driver.email || '—'}
                </p>
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[13px] text-slate-400 flex-shrink-0">phone</span>
                    {driver.phone || '—'}
                </p>
            </div>

            {/* Status */}
            <div className="flex items-center">
                <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[10px] font-bold uppercase tracking-wider border', statusConfig.cls)}>
                    <span className={cn('w-1.5 h-1.5 rounded-full', statusConfig.dot)} />
                    {statusConfig.label}
                </span>
            </div>

            {/* Trips */}
            <div className="flex items-center justify-center">
                <span className="text-sm font-black text-slate-900 dark:text-white">{driver.tripCount ?? 0}</span>
            </div>

            {/* Rating */}
            <div className="flex items-center">
                <StarRating rating={driver.avgRating} />
            </div>

            {/* Join date */}
            <div className="flex items-center">
                <span className="text-[11px] text-slate-500 font-medium">
                    {driver.created_at ? format(new Date(driver.created_at), 'MMM yyyy', { locale: fr }) : '—'}
                </span>
            </div>

            {/* Action menu */}
            <div className="flex items-center justify-end" onClick={e => e.stopPropagation()}>
                <DriverActionMenu
                    driver={driver}
                    onViewProfile={onViewProfile}
                />
            </div>
        </motion.div>
    )
})

/* ─── Mobile card fallback ──────────────────────────────────────── */
// (DriverRow shows as a card layout on mobile through parent's CSS grid change)

/* ─── Pagination Button ─────────────────────────────────────────── */
function PageBtn({ children, onClick, disabled, active }: {
    children: React.ReactNode; onClick: () => void; disabled?: boolean; active?: boolean
}) {
    return (
        <button
            onClick={onClick}
            disabled={disabled}
            className={cn(
                'w-8 h-8 flex items-center justify-center rounded-lg text-xs font-bold transition-all',
                active
                    ? 'bg-brand-green text-white shadow-lg shadow-brand-green/20'
                    : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white',
                disabled && 'opacity-40 cursor-not-allowed hover:bg-transparent'
            )}
        >
            {children}
        </button>
    )
}
