import React, { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { reviewsApi } from '../../services/api'
import toast from 'react-hot-toast'

interface ReviewModalProps {
    isOpen: boolean
    onClose: () => void
    booking: {
        id: string | number
        trip_id: string | number
        trip?: {
            driver_id?: string | number
            driver_name?: string
            driver_avatar?: string
            from_city?: string
            to_city?: string
        }
    }
}

const ReviewModal = ({ isOpen, onClose, booking }: ReviewModalProps) => {
    const [rating, setRating] = useState(0)
    const [hoveredRating, setHoveredRating] = useState(0)
    const [comment, setComment] = useState('')
    const queryClient = useQueryClient()

    const ratingLabels = ['', 'Très mauvais', 'Mauvais', 'Correct', 'Bien', 'Excellent']

    const mutation = useMutation({
        mutationFn: () => reviewsApi.create({
            bookingId: String(booking.id),
            tripId: String(booking.trip_id),
            revieweeId: String(booking.trip?.driver_id || ''),
            rating,
            comment: comment.trim() || undefined,
        }),
        onSuccess: () => {
            toast.success('Merci pour votre avis !')
            queryClient.invalidateQueries({ queryKey: ['my-bookings'] })
            onClose()
            setRating(0)
            setComment('')
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.message || 'Erreur lors de l\'envoi de l\'avis')
        }
    })

    if (!isOpen) return null

    const driverName = booking.trip?.driver_name ||
        (booking.trip as any)?.driver?.first_name
        ? `${(booking.trip as any)?.driver?.first_name} ${(booking.trip as any)?.driver?.last_name?.[0] || ''}.`
        : 'le conducteur'

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/50 backdrop-blur-sm animate-fade-in"
                onClick={onClose}
            />

            {/* Modal */}
            <div className="relative bg-white rounded-3xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto animate-fade-in-up">
                {/* Header */}
                <div className="bg-gradient-to-br from-brand-green to-brand-dark p-8 text-center text-white relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/2"></div>
                    <button
                        onClick={onClose}
                        className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
                    >
                        <span className="material-symbols-outlined text-lg">close</span>
                    </button>
                    <div className="w-16 h-16 bg-white/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
                        <span className="material-symbols-outlined text-3xl">rate_review</span>
                    </div>
                    <h2 className="text-xl font-extrabold tracking-tight">Évaluez votre trajet</h2>
                    <p className="text-white/70 text-sm mt-2 font-medium">
                        {booking.trip?.from_city} → {booking.trip?.to_city}
                    </p>
                </div>

                {/* Content */}
                <div className="p-8 space-y-8">
                    {/* Star Rating */}
                    <div className="text-center">
                        <p className="text-sm font-bold text-slate-500 mb-4">
                            Comment était votre trajet avec <span className="text-slate-900">{driverName}</span> ?
                        </p>
                        <div className="flex justify-center gap-2">
                            {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                    key={star}
                                    onMouseEnter={() => setHoveredRating(star)}
                                    onMouseLeave={() => setHoveredRating(0)}
                                    onClick={() => setRating(star)}
                                    className="group transition-transform hover:scale-110 active:scale-95"
                                >
                                    <span
                                        className={`material-symbols-outlined text-4xl transition-colors ${star <= (hoveredRating || rating)
                                            ? 'text-yellow-400 fill-1'
                                            : 'text-slate-200'
                                            }`}
                                    >
                                        star
                                    </span>
                                </button>
                            ))}
                        </div>
                        {(hoveredRating || rating) > 0 && (
                            <p className="text-sm font-bold text-brand-green mt-3 animate-fade-in">
                                {ratingLabels[hoveredRating || rating]}
                            </p>
                        )}
                    </div>

                    {/* Comment */}
                    <div>
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3 block">
                            Commentaire <span className="text-slate-300">(optionnel)</span>
                        </label>
                        <textarea
                            value={comment}
                            onChange={(e) => setComment(e.target.value.slice(0, 500))}
                            placeholder="Partagez votre expérience de voyage..."
                            rows={4}
                            className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl text-sm text-slate-900 font-medium resize-none focus:outline-none focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green transition-all placeholder:text-slate-400"
                        />
                        <p className="text-[10px] font-bold text-slate-300 text-right mt-1">
                            {comment.length}/500
                        </p>
                    </div>

                    {/* Submit */}
                    <button
                        onClick={() => mutation.mutate()}
                        disabled={rating === 0 || mutation.isPending}
                        className="w-full py-4 bg-slate-900 text-white rounded-2xl font-bold text-xs uppercase tracking-widest hover:bg-brand-green transition-all shadow-xl shadow-slate-900/10 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                        {mutation.isPending ? (
                            <>
                                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                Envoi...
                            </>
                        ) : (
                            <>
                                <span className="material-symbols-outlined text-lg">send</span>
                                Envoyer mon avis
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    )
}

export default ReviewModal
