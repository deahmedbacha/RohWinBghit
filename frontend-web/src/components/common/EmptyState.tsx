import React from 'react';
import { cn } from '@/utils/cn';

interface EmptyStateProps {
    title: string;
    description?: string;
    icon?: string;
    actionLabel?: string;
    onAction?: () => void;
    className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
    title,
    description,
    icon = 'inbox',
    actionLabel,
    onAction,
    className,
}) => {
    return (
        <div className={cn('flex flex-col items-center justify-center p-12 text-center bg-white rounded-2xl border border-dashed border-slate-200', className)}>
            <div className="w-16 h-16 rounded-full bg-slate-50 flex items-center justify-center mb-4 border border-slate-100">
                <span className="material-symbols-outlined text-slate-400 text-3xl">{icon}</span>
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-1">{title}</h3>
            {description && <p className="text-sm text-slate-500 max-w-xs mx-auto mb-6">{description}</p>}
            {actionLabel && onAction && (
                <button
                    onClick={onAction}
                    className="px-6 py-2.5 bg-brand-green text-white text-sm font-bold rounded-xl shadow-lg shadow-brand-green/20 hover:bg-brand-dark transition-all"
                >
                    {actionLabel}
                </button>
            )}
        </div>
    );
};

export default EmptyState;
