import React from 'react';
import { cn } from '@/utils/cn';

interface BadgeProps {
    variant?: 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'gray';
    size?: 'sm' | 'md';
    children: React.ReactNode;
    className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
    variant = 'gray',
    size = 'md',
    children,
    className,
}) => {
    const variants = {
        primary: 'bg-primary/10 text-primary font-bold',
        success: 'bg-success/10 text-success font-bold',
        warning: 'bg-warning/10 text-warning font-bold',
        danger: 'bg-danger/10 text-danger font-bold',
        info: 'bg-blue-50 text-blue-600 font-bold',
        gray: 'bg-slate-100 text-slate-500 font-bold',
    };

    const sizes = {
        sm: 'px-2 py-0.5 text-[10px] uppercase tracking-wider',
        md: 'px-2.5 py-1 text-xs uppercase tracking-wider',
    };

    return (
        <span className={cn('inline-flex items-center rounded-full leading-none', variants[variant], sizes[size], className)}>
            {children}
        </span>
    );
};

// Status Badge with dot indicator
interface StatusBadgeProps {
    status: 'active' | 'pending' | 'inactive' | 'completed' | 'cancelled' | 'full' | 'accepted' | 'waiting' | 'refused';
    showDot?: boolean;
    className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
    status,
    showDot = true,
    className,
}) => {
    const config: Record<StatusBadgeProps['status'], { label: string; variant: BadgeProps['variant'] }> = {
        active: { label: 'Actif', variant: 'success' },
        pending: { label: 'En attente', variant: 'warning' },
        inactive: { label: 'Inactif', variant: 'gray' },
        completed: { label: 'Terminé', variant: 'success' },
        cancelled: { label: 'Annulé', variant: 'danger' },
        full: { label: 'Complet', variant: 'warning' },
        accepted: { label: 'Accepté', variant: 'success' },
        waiting: { label: 'En attente', variant: 'warning' },
        refused: { label: 'Refusé', variant: 'danger' },
    };

    const item = config[status];
    if (!item) return null;

    const { label, variant } = item;

    return (
        <div className={cn('inline-flex items-center gap-1.5', className)}>
            {showDot && (
                <span
                    className={cn('w-1.5 h-1.5 rounded-full', {
                        'bg-success': variant === 'success',
                        'bg-warning': variant === 'warning',
                        'bg-danger': variant === 'danger',
                        'bg-slate-400': variant === 'gray',
                        'bg-blue-500': variant === 'info',
                        'bg-primary': variant === 'primary',
                    })}
                />
            )}
            <Badge variant={variant} size="sm">{label}</Badge>
        </div>
    );
};


export default Badge;


