import React from 'react';
import { cn } from '@/utils/cn';

interface ErrorStateProps {
    title?: string;
    message?: string;
    onRetry?: () => void;
    className?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
    title = "Oups ! Quelque chose s'est mal passé",
    message = "Nous n'avons pas pu charger les données. Veuillez réessayer.",
    onRetry,
    className,
}) => {
    return (
        <div className={cn('p-8 rounded-2xl bg-red-50 border border-red-100 text-center max-w-md mx-auto', className)}>
            <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="material-symbols-outlined text-red-500">error</span>
            </div>
            <h4 className="text-lg font-bold text-slate-900 mb-1">{title}</h4>
            <p className="text-sm text-slate-500 mb-6">{message}</p>
            {onRetry && (
                <button
                    onClick={onRetry}
                    className="px-6 py-2 bg-red-500 text-white text-sm font-bold rounded-lg hover:bg-red-600 transition-all flex items-center gap-2 mx-auto"
                >
                    <span className="material-symbols-outlined text-sm">refresh</span>
                    Réessayer
                </button>
            )}
        </div>
    );
};

export default ErrorState;
