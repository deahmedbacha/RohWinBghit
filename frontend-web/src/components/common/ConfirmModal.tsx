import React from 'react'

interface ConfirmModalProps {
    isOpen: boolean
    onClose: () => void
    onConfirm: () => void
    title: string
    message: string
    confirmLabel?: string
    cancelLabel?: string
    isLoading?: boolean
    destructive?: boolean
}

const ConfirmModal = ({
    isOpen,
    onClose,
    onConfirm,
    title,
    message,
    confirmLabel = 'Confirmer',
    cancelLabel = 'Annuler',
    isLoading = false,
    destructive = false,
}: ConfirmModalProps) => {
    if (!isOpen) return null

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/50 backdrop-blur-sm animate-fade-in"
                onClick={onClose}
            />

            {/* Modal */}
            <div className="relative bg-white rounded-3xl shadow-2xl w-full max-w-sm max-h-[90vh] overflow-y-auto animate-fade-in-up">
                <div className="p-8 text-center">
                    {/* Icon */}
                    <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-6 ${destructive ? 'bg-red-50' : 'bg-blue-50'
                        }`}>
                        <span className={`material-symbols-outlined text-3xl ${destructive ? 'text-red-500' : 'text-blue-500'
                            }`}>
                            {destructive ? 'warning' : 'help'}
                        </span>
                    </div>

                    <h3 className="text-xl font-bold text-slate-900 mb-3">{title}</h3>
                    <p className="text-sm text-slate-500 font-medium leading-relaxed mb-8">{message}</p>

                    {/* Actions */}
                    <div className="flex gap-3">
                        <button
                            onClick={onClose}
                            disabled={isLoading}
                            className="flex-1 py-3.5 rounded-2xl border-2 border-slate-100 text-slate-700 font-bold text-xs uppercase tracking-widest hover:bg-slate-50 transition-all disabled:opacity-50"
                        >
                            {cancelLabel}
                        </button>
                        <button
                            onClick={onConfirm}
                            disabled={isLoading}
                            className={`flex-1 py-3.5 rounded-2xl text-white font-bold text-xs uppercase tracking-widest transition-all shadow-lg disabled:opacity-50 flex items-center justify-center gap-2 ${destructive
                                ? 'bg-red-500 hover:bg-red-600 shadow-red-500/20'
                                : 'bg-brand-green hover:bg-brand-dark shadow-brand-green/20'
                                }`}
                        >
                            {isLoading ? (
                                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                            ) : (
                                confirmLabel
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default ConfirmModal
