import { motion, AnimatePresence } from 'framer-motion'
import { useDriverDetail, useDriverMutations } from '../../hooks/useDrivers'
import { resolveMediaUrl } from '../../utils/media'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import { cn } from '@/utils/cn'

interface Props {
  driverId: string | null
  onClose: () => void
}

const StarRating = ({ rating }: { rating: number | null }) => {
  const r = rating ?? 0
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map(i => (
        <span key={i} className={cn('material-symbols-outlined text-sm',
          i <= Math.round(r) ? 'text-amber-400' : 'text-slate-600'
        )}>star</span>
      ))}
      <span className="ml-1 text-xs font-bold text-slate-400">{rating ? rating.toFixed(1) : '—'}</span>
    </div>
  )
}

const StatusBadge = ({ verified, active }: { verified: boolean; active: boolean }) => {
  if (!active) return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold bg-red-500/20 text-red-400 border border-red-500/30 uppercase tracking-wider">
      <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />Suspendu
    </span>
  )
  if (verified) return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 uppercase tracking-wider">
      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />Vérifié
    </span>
  )
  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30 uppercase tracking-wider">
      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />En attente
    </span>
  )
}

const TripStatusBadge = ({ status }: { status: string }) => {
  const map: Record<string, string> = {
    completed: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    cancelled: 'bg-red-500/10 text-red-400 border-red-500/20',
    in_progress: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
    scheduled: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  }
  const label: Record<string, string> = {
    completed: 'Terminé', cancelled: 'Annulé', in_progress: 'En cours', scheduled: 'Planifié',
  }
  return (
    <span className={cn('px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase border', map[status] || 'bg-slate-700 text-slate-400 border-slate-600')}>
      {label[status] || status}
    </span>
  )
}

export default function DriverDetailDrawer({ driverId, onClose }: Props) {
  const { data: driver, isLoading } = useDriverDetail(driverId)
  const { verifyMutation, suspendMutation, deleteMutation } = useDriverMutations()

  const initials = driver
    ? `${driver.first_name?.[0] ?? ''}${driver.last_name?.[0] ?? ''}`.toUpperCase()
    : '??'

  const handleDelete = () => {
    if (!driver) return
    if (window.confirm(`Supprimer définitivement ${driver.first_name} ${driver.last_name} ?`)) {
      deleteMutation.mutate(driver.id, { onSuccess: onClose })
    }
  }

  return (
    <AnimatePresence>
      {driverId && (
        <>
          {/* Backdrop */}
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40"
            onClick={onClose}
          />

          {/* Drawer */}
          <motion.div
            key="drawer"
            initial={{ x: '100%', opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 35 }}
            className="fixed right-0 top-0 h-full w-full max-w-[480px] bg-slate-950 border-l border-white/5 z-50 flex flex-col shadow-2xl"
          >
            {/* Header bar */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/5 bg-slate-900/60 backdrop-blur-xl flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-2 h-2 rounded-full bg-brand-green" />
                <span className="text-white font-bold text-sm tracking-tight">Profil Conducteur</span>
              </div>
              <button
                onClick={onClose}
                className="w-9 h-9 flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-all"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {/* Scrollable body */}
            <div className="flex-1 overflow-y-auto">
              {isLoading ? (
                <div className="flex flex-col gap-5 p-6 animate-pulse">
                  <div className="flex items-center gap-4">
                    <div className="w-20 h-20 rounded-2xl bg-white/5" />
                    <div className="flex-1 space-y-2">
                      <div className="h-5 bg-white/5 rounded-lg w-40" />
                      <div className="h-3 bg-white/5 rounded-lg w-24" />
                    </div>
                  </div>
                  {[...Array(4)].map((_, i) => (
                    <div key={i} className="h-16 bg-white/5 rounded-2xl" />
                  ))}
                </div>
              ) : driver ? (
                <div className="p-6 space-y-6">
                  {/* Profile header */}
                  <div className="flex items-center gap-4">
                    <div className="relative flex-shrink-0">
                      {driver.avatar_url ? (
                        <img
                          src={resolveMediaUrl(driver.avatar_url)}
                          className="w-20 h-20 rounded-2xl object-cover ring-2 ring-white/10"
                          alt=""
                        />
                      ) : (
                        <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-brand-green/30 to-blue-600/30 flex items-center justify-center ring-2 ring-white/10">
                          <span className="text-2xl font-black text-white">{initials}</span>
                        </div>
                      )}
                      {driver.is_verified && (
                        <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-brand-green rounded-full flex items-center justify-center ring-2 ring-slate-950">
                          <span className="material-symbols-outlined text-[11px] text-white">check</span>
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-xl font-black text-white tracking-tight capitalize truncate">
                        {driver.first_name} {driver.last_name}
                      </h2>
                      <div className="mt-1 mb-2">
                        <StarRating rating={driver.avgRating} />
                      </div>
                      <StatusBadge verified={driver.is_verified} active={driver.is_active} />
                    </div>
                  </div>

                  {/* Stats Row */}
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { label: 'Trajets', value: driver.completedTrips ?? 0, icon: 'route' },
                      { label: 'Avis', value: driver.reviewCount ?? 0, icon: 'reviews' },
                      { label: 'Note', value: driver.avgRating ? `${driver.avgRating}/5` : '—', icon: 'star' },
                    ].map(stat => (
                      <div key={stat.label} className="bg-white/[0.04] border border-white/5 rounded-2xl p-3 text-center">
                        <span className="material-symbols-outlined text-brand-green text-lg">{stat.icon}</span>
                        <p className="text-lg font-black text-white mt-1">{stat.value}</p>
                        <p className="text-[9px] text-slate-500 uppercase tracking-widest font-bold">{stat.label}</p>
                      </div>
                    ))}
                  </div>

                  {/* Contact */}
                  <div className="bg-white/[0.04] border border-white/5 rounded-2xl p-4 space-y-3">
                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Contact</p>
                    <div className="space-y-2">
                      <div className="flex items-center gap-3 text-sm">
                        <span className="material-symbols-outlined text-[16px] text-slate-500">mail</span>
                        <span className="text-slate-300">{driver.email || '—'}</span>
                      </div>
                      <div className="flex items-center gap-3 text-sm">
                        <span className="material-symbols-outlined text-[16px] text-slate-500">phone</span>
                        <span className="text-slate-300">{driver.phone || '—'}</span>
                      </div>
                      <div className="flex items-center gap-3 text-sm">
                        <span className="material-symbols-outlined text-[16px] text-slate-500">calendar_today</span>
                        <span className="text-slate-300">Membre depuis {driver.created_at ? format(new Date(driver.created_at), 'MMMM yyyy', { locale: fr }) : '—'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Verification Timeline */}
                  <div className="bg-white/[0.04] border border-white/5 rounded-2xl p-4">
                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-4">Parcours de vérification</p>
                    <div className="space-y-3">
                      {[
                        { label: 'Inscription soumise', done: true },
                        { label: 'Documents en cours d\'examen', done: driver.is_verified || driver.verification_status === 'in_review' },
                        { label: 'Identité vérifiée', done: driver.is_verified },
                      ].map((step, i) => (
                        <div key={i} className="flex items-center gap-3">
                          <div className={cn('w-6 h-6 rounded-full flex items-center justify-center ring-2 flex-shrink-0',
                            step.done ? 'bg-brand-green ring-brand-green/30' : 'bg-slate-800 ring-white/5'
                          )}>
                            <span className="material-symbols-outlined text-[12px] text-white">{step.done ? 'check' : 'radio_button_unchecked'}</span>
                          </div>
                          <span className={cn('text-sm', step.done ? 'text-white font-medium' : 'text-slate-500')}>{step.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Vehicles */}
                  {driver.vehicles && driver.vehicles.length > 0 && (
                    <div>
                      <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">Véhicules ({driver.vehicles.length})</p>
                      <div className="space-y-2">
                        {driver.vehicles.map((v: any) => (
                          <div key={v.id} className="flex items-center gap-3 bg-white/[0.04] border border-white/5 rounded-xl p-3">
                            {v.image_url ? (
                              <img src={resolveMediaUrl(v.image_url)} className="w-12 h-10 rounded-lg object-cover" alt="" />
                            ) : (
                              <div className="w-12 h-10 rounded-lg bg-white/5 flex items-center justify-center">
                                <span className="material-symbols-outlined text-slate-600 text-lg">directions_car</span>
                              </div>
                            )}
                            <div className="flex-1 min-w-0">
                              <p className="font-bold text-white text-sm truncate">{v.make} {v.model}</p>
                              <p className="text-[10px] text-slate-500">{v.year} · {v.color} · {v.vehicle_type}</p>
                            </div>
                            <span className={cn('text-[9px] font-bold px-2 py-1 rounded-lg border',
                              v.is_verified ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
                                : 'text-amber-400 bg-amber-500/10 border-amber-500/20'
                            )}>
                              {v.is_verified ? 'OK' : 'En attente'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Recent Trips */}
                  {driver.recentTrips && driver.recentTrips.length > 0 && (
                    <div>
                      <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">Derniers trajets</p>
                      <div className="space-y-2">
                        {driver.recentTrips.map((trip: any) => (
                          <div key={trip.id} className="flex items-center justify-between gap-3 bg-white/[0.04] border border-white/5 rounded-xl p-3">
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-bold text-white truncate">{trip.from_city} → {trip.to_city}</p>
                              <p className="text-[10px] text-slate-500 mt-0.5">
                                {trip.departure_time ? format(new Date(trip.departure_time), 'dd MMM yyyy', { locale: fr }) : '—'}
                              </p>
                            </div>
                            <TripStatusBadge status={trip.status} />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center justify-center h-64 text-slate-500">
                  <p>Introuvable</p>
                </div>
              )}
            </div>

            {/* Footer Actions */}
            {driver && (
              <div className="flex-shrink-0 border-t border-white/5 bg-slate-900/60 backdrop-blur-xl p-4 space-y-3">
                {/* Verify button — show if not yet verified */}
                {!driver.is_verified && driver.is_active && (
                  <button
                    onClick={() => verifyMutation.mutate(driver.id, { onSuccess: onClose })}
                    disabled={verifyMutation.isPending}
                    className="w-full h-12 bg-brand-green hover:bg-green-500 text-white font-bold text-xs uppercase tracking-widest rounded-xl flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-lg">verified</span>
                    Vérifier le conducteur
                  </button>
                )}

                <div className="flex gap-3">
                  <button
                    onClick={() => suspendMutation.mutate(driver.id)}
                    disabled={suspendMutation.isPending}
                    className={cn(
                      'flex-1 h-11 font-bold text-xs uppercase tracking-widest rounded-xl flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-50 border',
                      driver.is_active
                        ? 'bg-amber-500/10 text-amber-400 border-amber-500/20 hover:bg-amber-500/20'
                        : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20'
                    )}
                  >
                    <span className="material-symbols-outlined text-lg">{driver.is_active ? 'block' : 'check_circle'}</span>
                    {driver.is_active ? 'Suspendre' : 'Réactiver'}
                  </button>

                  <button
                    onClick={handleDelete}
                    disabled={deleteMutation.isPending}
                    className="flex-1 h-11 bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 font-bold text-xs uppercase tracking-widest rounded-xl flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-lg">delete</span>
                    Supprimer
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
