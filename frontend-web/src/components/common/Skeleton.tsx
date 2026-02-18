import React from 'react';
import { cn } from '@/utils/cn';

interface SkeletonProps {
    className?: string;
    variant?: 'text' | 'rect' | 'circle';
}

export const Skeleton: React.FC<SkeletonProps> = ({ className, variant = 'rect' }) => {
    return (
        <div
            className={cn(
                'animate-pulse bg-slate-200 dark:bg-slate-800',
                {
                    'rounded': variant === 'text',
                    'rounded-xl': variant === 'rect',
                    'rounded-full': variant === 'circle',
                },
                className
            )}
        />
    );
};

export const CardSkeleton = () => (
    <div className="card-standard p-5 space-y-4">
        <div className="flex items-center gap-3">
            <Skeleton variant="circle" className="w-10 h-10" />
            <div className="space-y-2 flex-1">
                <Skeleton variant="text" className="h-4 w-1/3" />
                <Skeleton variant="text" className="h-3 w-1/4" />
            </div>
        </div>
        <Skeleton variant="rect" className="h-32 w-full" />
        <div className="flex justify-between items-center">
            <Skeleton variant="text" className="h-6 w-20" />
            <Skeleton variant="text" className="h-10 w-24 rounded-lg" />
        </div>
    </div>
);
