import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { cn } from '@/utils/cn'
import type { UserStats, UserStatusFilter } from '../../../types/admin/user.types'

function useCountUp(target: number, duration = 1000) {
  const [value, setValue] = useState(0)
  const raf = useRef<number>()
  useEffect(() => {
    const start = performance.now()
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1)
      setValue(Math.round(progress * target))
      if (progress < 1) raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
    return () => { if (raf.current) cancelAnimationFrame(raf.current) }
  }, [target, duration])
  return value
}

interface KpiCardProps {
  label: string
  value: number
  icon: string
  gradient: string
  border: string
  textColor: string
  trend?: number | null
  pulse?: boolean
  onClick?: () => void
  delay?: number
}

function KpiCard({ label, value, icon, gradient, border, textColor, trend, pulse, onClick, delay = 0 }: KpiCardProps) {
  const count = useCountUp(value, 900)
  const trendPos = trend !== undefined && trend !== null && trend > 0
  const trendNeg = trend !== undefined && trend !== null && trend < 0

  return (
    <motion.button
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, type: 'spring', stiffness: 300, damping: 28 }}
      whileHover={{ y: -4, scale: 1.01 }}
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      className={cn(
        'relative text-left w-full bg-gradient-to-br border rounded-2xl p-5 overflow-hidden backdrop-blur-sm',
        'transition-all cursor-pointer group',
        gradient, border
      )}
    >
      {/* Glow orb */}
      <div className={cn('absolute -top-4 -right-4 w-24 h-24 rounded-full blur-3xl opacity-20 group-hover:opacity-30 transition-opacity', textColor.replace('text-', 'bg-'))} />

      <div className="relative flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-1">{label}</p>
          <p className={cn('text-4xl font-black tracking-tight', textColor)}>{count.toLocaleString('fr-FR')}</p>
          {trend !== null && trend !== undefined && (
            <div className={cn('flex items-center gap-1 mt-2 text-[10px] font-bold',
              trendPos ? 'text-emerald-400' : trendNeg ? 'text-red-400' : 'text-slate-500'
            )}>
              <span className="material-symbols-outlined text-[12px]">
                {trendPos ? 'trending_up' : trendNeg ? 'trending_down' : 'trending_flat'}
              </span>
              {Math.abs(trend ?? 0)} ce mois
            </div>
          )}
        </div>
        <div className={cn(
          'w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 relative',
          'bg-white/10 group-hover:bg-white/15 transition-colors'
        )}>
          <span className={cn('material-symbols-outlined text-2xl', textColor)}>{icon}</span>
          {pulse && value > 0 && (
            <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-amber-400">
              <span className="absolute inset-0 rounded-full bg-amber-400 animate-ping opacity-75" />
            </span>
          )}
        </div>
      </div>
    </motion.button>
  )
}

interface Props {
  stats: UserStats | undefined
  isLoading: boolean
  onFilterChange: (status: UserStatusFilter | 'all') => void
}

export default function UserKpiCards({ stats, isLoading, onFilterChange }: Props) {
  const s = stats ?? { total: 0, active: 0, pending: 0, suspended: 0, newThisMonth: 0, newLastMonth: 0 }
  const trend = s.newThisMonth - (stats?.newLastMonth ?? 0)

  const cards = [
    {
      label: 'Total utilisateurs',
      value: s.total,
      icon: 'group',
      gradient: 'from-slate-800/80 to-slate-900/40',
      border: 'border-slate-700/40',
      textColor: 'text-white',
      trend: null,
      onClick: () => onFilterChange('all'),
    },
    {
      label: 'Actifs',
      value: s.active,
      icon: 'check_circle',
      gradient: 'from-emerald-950/60 to-slate-900/40',
      border: 'border-emerald-700/30',
      textColor: 'text-emerald-400',
      trend: null,
      onClick: () => onFilterChange('verified'),
    },
    {
      label: 'En attente',
      value: s.pending,
      icon: 'schedule',
      gradient: 'from-amber-950/60 to-slate-900/40',
      border: 'border-amber-700/30',
      textColor: 'text-amber-400',
      trend: null,
      pulse: true,
      onClick: () => onFilterChange('pending'),
    },
    {
      label: 'Suspendus',
      value: s.suspended,
      icon: 'block',
      gradient: 'from-red-950/60 to-slate-900/40',
      border: 'border-red-700/30',
      textColor: 'text-red-400',
      trend: null,
      onClick: () => onFilterChange('suspended'),
    },
    {
      label: 'Nouveaux ce mois',
      value: s.newThisMonth,
      icon: 'trending_up',
      gradient: 'from-blue-950/60 to-slate-900/40',
      border: 'border-blue-700/30',
      textColor: 'text-blue-400',
      trend,
      onClick: () => onFilterChange('all'),
    },
  ] as const

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="h-28 rounded-2xl bg-white/5 border border-white/5 animate-pulse" />
        ))}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
      {cards.map((card, i) => (
        <KpiCard key={card.label} {...card} delay={i * 0.07} />
      ))}
    </div>
  )
}
