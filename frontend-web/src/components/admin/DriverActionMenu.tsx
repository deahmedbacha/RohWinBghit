import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useDriverMutations } from '../../hooks/useDrivers'
import { cn } from '@/utils/cn'

interface Props {
  driver: any
  onViewProfile: () => void
  onConfirmDelete?: () => void
}

export default function DriverActionMenu({ driver, onViewProfile }: Props) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const { verifyMutation, suspendMutation, deleteMutation } = useDriverMutations()

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const close = () => setOpen(false)

  const handleDelete = () => {
    close()
    if (window.confirm(`Supprimer ${driver.first_name} ${driver.last_name} ?`)) {
      deleteMutation.mutate(driver.id)
    }
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-9 h-9 flex items-center justify-center rounded-xl bg-white/[0.04] hover:bg-white/10 text-slate-400 hover:text-white transition-all border border-white/5 hover:border-white/10"
      >
        <span className="material-symbols-outlined text-[18px]">more_vert</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: -4 }}
            transition={{ duration: 0.12 }}
            className="absolute right-0 top-full mt-2 w-52 bg-slate-900 border border-white/10 rounded-2xl shadow-2xl shadow-black/50 z-50 overflow-hidden"
          >
            <div className="p-1">
              {/* View profile */}
              <MenuItem
                icon="person"
                label="Voir le profil"
                onClick={() => { close(); onViewProfile() }}
              />

              {/* Verify if pending */}
              {!driver.is_verified && driver.is_active && (
                <MenuItem
                  icon="verified"
                  label="Vérifier"
                  className="text-brand-green"
                  onClick={() => { close(); verifyMutation.mutate(driver.id) }}
                />
              )}

              {/* Suspend / reactivate */}
              <MenuItem
                icon={driver.is_active ? 'block' : 'check_circle'}
                label={driver.is_active ? 'Suspendre' : 'Réactiver'}
                className={driver.is_active ? 'text-amber-400' : 'text-emerald-400'}
                onClick={() => { close(); suspendMutation.mutate(driver.id) }}
              />

              <div className="mx-2 my-1 border-t border-white/5" />

              {/* Delete */}
              <MenuItem
                icon="delete"
                label="Supprimer"
                className="text-red-400"
                onClick={handleDelete}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function MenuItem({
  icon, label, onClick, className,
}: {
  icon: string; label: string; onClick: () => void; className?: string
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium',
        'text-slate-300 hover:bg-white/5 hover:text-white transition-all text-left',
        className
      )}
    >
      <span className="material-symbols-outlined text-[17px]">{icon}</span>
      {label}
    </button>
  )
}
