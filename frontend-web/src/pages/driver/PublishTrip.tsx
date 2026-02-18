import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'
import { tripsApi, wilayasApi, vehiclesApi } from '../../services/api'
import { useQuery } from '@tanstack/react-query'
import { WILAYA_COORDS } from '../../constants/wilayaCoords'
import TripMap from '../../components/trips/TripMap'
import { useAuthStore } from '../../store/authStore'
import { cn } from '@/utils/cn'

const tripSchema = z.object({
  fromWilayaId: z.number().min(1, 'Sélectionnez une wilaya de départ'),
  fromCity: z.string().min(2, 'Ville de départ requise'),
  toWilayaId: z.number().min(1, 'Sélectionnez une wilaya d\'arrivée'),
  toCity: z.string().min(2, 'Ville d\'arrivée requise'),
  departureDate: z.string().min(1, 'Date requise'),
  departureTime: z.string().min(1, 'Heure requise'),
  availableSeats: z.number().min(1).max(8),
  pricePerSeat: z.number().min(100, 'Prix minimum 100 DZD'),
  vehicleId: z.string().min(1, 'Sélectionnez un véhicule'),
  luggageAllowed: z.boolean(),
  smokingAllowed: z.boolean(),
  petsAllowed: z.boolean(),
  instantBooking: z.boolean(),
  description: z.string().optional(),
})

type TripFormData = z.infer<typeof tripSchema>

const steps = [
  { id: 1, title: 'Itinéraire', icon: 'location_on' },
  { id: 2, title: 'Date & Heure', icon: 'calendar_month' },
  { id: 3, title: 'Détails', icon: 'directions_car' },
  { id: 4, title: 'Confirmation', icon: 'check_circle' },
]

const PublishTrip = () => {
  const [currentStep, setCurrentStep] = useState(1)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const navigate = useNavigate()
  const { user } = useAuthStore()

  const { data: wilayas } = useQuery({
    queryKey: ['wilayas'],
    queryFn: async () => {
      const response = await wilayasApi.getAll()
      return response.data.data
    },
  })

  const { data: vehicles } = useQuery({
    queryKey: ['my-vehicles'],
    queryFn: async () => {
      const response = await vehiclesApi.getMyVehicles()
      return response.data.data
    },
  })

  const {
    register,
    handleSubmit,
    watch,
    trigger,
    setValue,
    formState: { errors },
  } = useForm<TripFormData>({
    resolver: zodResolver(tripSchema),
    defaultValues: {
      availableSeats: 3,
      pricePerSeat: 500,
      luggageAllowed: true,
      smokingAllowed: false,
      petsAllowed: false,
      instantBooking: false,
    },
  })

  const formData = watch()

  const handleSwap = () => {
    const from = formData.fromWilayaId;
    const fromCity = formData.fromCity;
    const to = formData.toWilayaId;
    const toCity = formData.toCity;

    setValue('fromWilayaId', to);
    setValue('fromCity', toCity);
    setValue('toWilayaId', from);
    setValue('toCity', fromCity);
  }

  const onSubmit = async (data: TripFormData) => {
    setIsSubmitting(true)
    try {
      const fromCoords = WILAYA_COORDS[data.fromWilayaId];
      const toCoords = WILAYA_COORDS[data.toWilayaId];

      const R = 6371;
      const dLat = (toCoords[0] - fromCoords[0]) * Math.PI / 180;
      const dLon = (toCoords[1] - fromCoords[1]) * Math.PI / 180;
      const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(fromCoords[0] * Math.PI / 180) * Math.cos(toCoords[0] * Math.PI / 180) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      const distance = Math.round(R * c * 1.25);
      const durationMinutes = Math.round((distance / 80) * 60);

      const enrichedData = {
        ...data,
        fromLatitude: fromCoords[0],
        fromLongitude: fromCoords[1],
        toLatitude: toCoords[0],
        toLongitude: toCoords[1],
        distanceKm: distance,
        durationMinutes: durationMinutes,
        totalPrice: data.pricePerSeat * data.availableSeats
      };

      await tripsApi.create(enrichedData)
      toast.success('Trajet publié avec succès!')
      navigate('/driver/my-trips')
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Erreur lors de la publication')
    } finally {
      setIsSubmitting(false)
    }
  }

  const nextStep = async () => {
    let fieldsToValidate: (any)[] = []

    if (currentStep === 1) {
      fieldsToValidate = ['fromWilayaId', 'fromCity', 'toWilayaId', 'toCity']
    } else if (currentStep === 2) {
      fieldsToValidate = ['departureDate', 'departureTime', 'availableSeats', 'pricePerSeat']
    } else if (currentStep === 3) {
      fieldsToValidate = ['vehicleId']
    }

    const isValid = await trigger(fieldsToValidate)

    if (isValid && currentStep < steps.length) {
      setCurrentStep(currentStep + 1)
    }
  }

  const prevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1)
    }
  }

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex flex-col xl:flex-row gap-12 min-h-[calc(100vh-12rem)]">

        {/* Left Column: Form Section */}
        <div className="flex-1 space-y-12">
          <div>
            <h1 className="text-4xl font-black text-slate-900 tracking-tight mb-2">Publier un trajet</h1>
            <p className="text-slate-500 font-medium">Partagez votre route et optimisez vos frais de voyage.</p>
          </div>

          {/* Steps Indicator */}
          <div className="flex items-center justify-between relative px-2">
            <div className="absolute top-1/2 left-0 w-full h-0.5 bg-slate-50 -z-10 transform -translate-y-1/2"></div>
            {steps.map((step) => {
              const isCompleted = currentStep > step.id;
              const isActive = currentStep === step.id;

              return (
                <div key={step.id} className="flex flex-col items-center gap-3 bg-white px-4 rounded-2xl border border-transparent transition-all">
                  <div
                    className={cn(
                      "w-12 h-12 rounded-2xl flex items-center justify-center font-black transition-all duration-500 border-2",
                      isActive
                        ? "bg-slate-900 text-white border-slate-900 shadow-2xl shadow-slate-200 rotate-6"
                        : isCompleted
                          ? "bg-brand-green text-white border-brand-green"
                          : "bg-white text-slate-200 border-slate-50"
                    )}
                  >
                    {isCompleted ? <span className="material-symbols-outlined font-black">check</span> : step.id}
                  </div>
                  <span
                    className={cn(
                      "text-[9px] font-black uppercase tracking-[0.2em] hidden md:block transition-colors",
                      isActive ? "text-slate-900" : "text-slate-300"
                    )}
                  >
                    {step.title}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="bg-white rounded-[3rem] p-10 border border-slate-100 shadow-soft relative overflow-hidden group">
            <div className="absolute inset-0 opacity-[0.02] zellige-pattern pointer-events-none transition-transform duration-1000 group-hover:scale-110"></div>

            <form className="relative z-10">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentStep}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.4 }}
                >
                  {currentStep === 1 && (
                    <div className="space-y-10">
                      <div>
                        <h2 className="text-2xl font-black text-slate-900 tracking-tight mb-2">Itinéraire de voyage</h2>
                        <p className="text-sm text-slate-400 font-medium italic">Spécifiez précisément vos points de rencontre.</p>
                      </div>

                      <div className="space-y-8 relative">
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-4 block">Départ</label>
                          <div className="flex gap-4">
                            <select
                              {...register('fromWilayaId', { valueAsNumber: true })}
                              className="w-[140px] bg-slate-50 border border-slate-100 rounded-2xl py-4 px-5 font-black text-slate-900 focus:ring-4 focus:ring-brand-green/10 focus:border-brand-green outline-none transition-all appearance-none cursor-pointer"
                            >
                              <option value="">Wilaya</option>
                              {wilayas?.map((w: any) => <option key={w.code} value={w.code}>{w.code} - {w.name}</option>)}
                            </select>
                            <input
                              {...register('fromCity')}
                              className="flex-1 bg-slate-50 border border-slate-100 rounded-2xl py-4 px-6 font-black text-slate-900 focus:ring-4 focus:ring-brand-green/10 focus:border-brand-green outline-none transition-all placeholder:text-slate-300"
                              placeholder="Ville / Quartier précis"
                            />
                          </div>
                        </div>

                        <div className="flex justify-center -my-4 relative z-20">
                          <button
                            type="button"
                            onClick={handleSwap}
                            className="w-12 h-12 bg-white border border-slate-100 p-2 rounded-2xl text-slate-300 hover:text-brand-green hover:rotate-180 hover:shadow-xl transition-all shadow-soft flex items-center justify-center group/swap"
                          >
                            <span className="material-symbols-outlined font-black group-hover/swap:scale-110 transition-transform">swap_vert</span>
                          </button>
                        </div>

                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-4 block">Arrivée</label>
                          <div className="flex gap-4">
                            <select
                              {...register('toWilayaId', { valueAsNumber: true })}
                              className="w-[140px] bg-slate-50 border border-slate-100 rounded-2xl py-4 px-5 font-black text-slate-900 focus:ring-4 focus:ring-brand-green/10 focus:border-brand-green outline-none transition-all appearance-none cursor-pointer"
                            >
                              <option value="">Wilaya</option>
                              {wilayas?.map((w: any) => <option key={w.code} value={w.code}>{w.code} - {w.name}</option>)}
                            </select>
                            <input
                              {...register('toCity')}
                              className="flex-1 bg-slate-50 border border-slate-100 rounded-2xl py-4 px-6 font-black text-slate-900 focus:ring-4 focus:ring-brand-green/10 focus:border-brand-green outline-none transition-all placeholder:text-slate-300"
                              placeholder="Destination finale"
                            />
                          </div>
                        </div>

                        {(errors.fromWilayaId || errors.fromCity || errors.toWilayaId || errors.toCity) && (
                          <div className="bg-red-50 text-red-500 p-4 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center gap-3 border border-red-100">
                            <span className="material-symbols-outlined text-sm font-black">error</span>
                            Localisation incomplète
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {currentStep === 2 && (
                    <div className="space-y-10">
                      <div>
                        <h2 className="text-2xl font-black text-slate-900 tracking-tight mb-2">Planification temporelle</h2>
                        <p className="text-sm text-slate-400 font-medium italic">Soyez ponctuel pour garantir une bonne note.</p>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-4 block">Date de départ</label>
                          <input
                            {...register('departureDate')}
                            type="date"
                            min={new Date().toISOString().split('T')[0]}
                            className="w-full bg-slate-50 border border-slate-100 rounded-2xl py-4 px-6 font-black text-slate-900 focus:ring-4 focus:ring-brand-green/10 focus:border-brand-green outline-none transition-all appearance-none"
                          />
                        </div>

                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-4 block">Heure de départ</label>
                          <input
                            {...register('departureTime')}
                            type="time"
                            className="w-full bg-slate-50 border border-slate-100 rounded-2xl py-4 px-6 font-black text-slate-900 focus:ring-4 focus:ring-brand-green/10 focus:border-brand-green outline-none transition-all appearance-none"
                          />
                        </div>
                      </div>

                      <div className="pt-10 border-t border-slate-50 grid grid-cols-2 gap-8">
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-4 block">Places disponibles</label>
                          <div className="relative">
                            <select {...register('availableSeats', { valueAsNumber: true })} className="w-full bg-slate-50 border border-slate-100 rounded-2xl py-4 px-6 font-black text-slate-900 focus:ring-4 focus:ring-brand-green/10 focus:border-brand-green outline-none transition-all appearance-none cursor-pointer">
                              {[1, 2, 3, 4, 5, 6, 7, 8].map(n => <option key={n} value={n}>{n} Places</option>)}
                            </select>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-4 block">Prix par siège (DZD)</label>
                          <input {...register('pricePerSeat', { valueAsNumber: true })} type="number" step="50" className="w-full bg-slate-50 border border-slate-100 rounded-2xl py-4 px-6 font-black text-slate-900 focus:ring-4 focus:ring-brand-green/10 focus:border-brand-green outline-none transition-all placeholder:text-slate-300" />
                        </div>
                      </div>
                    </div>
                  )}

                  {currentStep === 3 && (
                    <div className="space-y-10">
                      <div>
                        <h2 className="text-2xl font-black text-slate-900 tracking-tight mb-2">Confort & Options</h2>
                        <p className="text-sm text-slate-400 font-medium italic">Personnalisez l'expérience de voyage.</p>
                      </div>

                      <div className="space-y-8">
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-4 block">Véhicule utilisé</label>
                          <select
                            {...register('vehicleId')}
                            className="w-full bg-slate-50 border border-slate-100 rounded-2xl py-5 px-6 font-black text-slate-900 focus:ring-4 focus:ring-brand-green/10 focus:border-brand-green outline-none transition-all appearance-none cursor-pointer"
                          >
                            <option value="">Choisir un véhicule...</option>
                            {vehicles?.map((v: any) => (
                              <option key={v.id} value={v.id}>
                                {v.make} {v.model} - {v.color} ({v.year})
                              </option>
                            ))}
                          </select>
                          {(!vehicles || vehicles.length === 0) && (
                            <p className="mt-4 text-[10px] font-black text-amber-600 uppercase tracking-widest flex items-center gap-2 bg-amber-50 px-4 py-2 rounded-xl border border-amber-100">
                              <span className="material-symbols-outlined text-sm font-black">warning</span>
                              Aucun véhicule enregistré
                            </p>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                          {[
                            { name: 'luggageAllowed', icon: 'luggage', label: 'Grands Bagages' },
                            { name: 'smokingAllowed', icon: 'smoking_rooms', label: 'Espace Fumeur' },
                            { name: 'petsAllowed', icon: 'pets', label: 'Animaux' },
                            { name: 'instantBooking', icon: 'bolt', label: 'Réservation Instantanée' },
                          ].map((pref) => (
                            <label key={pref.name} className="flex items-center gap-4 p-5 rounded-[1.5rem] bg-slate-50 border border-slate-50 cursor-pointer hover:bg-white hover:border-brand-green hover:shadow-xl transition-all group/opt">
                              <input
                                //@ts-ignore
                                {...register(pref.name)}
                                type="checkbox"
                                className="w-6 h-6 text-brand-green border-slate-200 rounded-lg focus:ring-brand-green"
                              />
                              <div className="flex items-center gap-3">
                                <span className="material-symbols-outlined text-slate-300 font-black group-hover/opt:text-brand-green transition-colors">{pref.icon}</span>
                                <span className="text-xs font-black text-slate-900 group-hover/opt:text-brand-green transition-colors">{pref.label}</span>
                              </div>
                            </label>
                          ))}
                        </div>

                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-4 block">Commentaire (Facultatif)</label>
                          <textarea
                            {...register('description')}
                            className="w-full bg-slate-50 border border-slate-100 rounded-[1.5rem] p-6 font-medium text-slate-900 focus:ring-4 focus:ring-brand-green/10 focus:border-brand-green outline-none transition-all h-32 resize-none placeholder:text-slate-300"
                            placeholder="Précisions sur le point de rendez-vous, etc."
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {currentStep === 4 && (
                    <div className="space-y-10">
                      <div>
                        <h2 className="text-2xl font-black text-slate-900 tracking-tight mb-2">Vérification Finale</h2>
                        <p className="text-sm text-slate-400 font-medium italic">Confirmez les détails de votre annonce.</p>
                      </div>

                      <div className="space-y-6">
                        <div className="bg-slate-900 rounded-[2.5rem] p-8 text-white relative overflow-hidden shadow-2xl shadow-slate-200">
                          <div className="absolute top-0 right-0 w-48 h-48 bg-brand-green/10 blur-[60px] -translate-y-1/2 translate-x-1/2"></div>

                          <div className="relative z-10 flex flex-col gap-6">
                            <div className="flex items-center justify-between">
                              <p className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em]">Itinéraire</p>
                              <span className="px-3 py-1 bg-white/10 rounded-lg text-[9px] font-black uppercase tracking-widest text-brand-green">Validation Requise</span>
                            </div>

                            <h3 className="text-2xl font-black tracking-tight leading-tight">
                              {wilayas?.find((w: any) => w.code === formData.fromWilayaId)?.name}
                              <span className="text-brand-green mx-4">→</span>
                              {wilayas?.find((w: any) => w.code === formData.toWilayaId)?.name}
                            </h3>

                            <div className="flex flex-wrap gap-4 pt-4 border-t border-white/5">
                              <div className="flex items-center gap-2">
                                <span className="material-symbols-outlined text-brand-green text-sm font-black">calendar_today</span>
                                <span className="text-sm font-black capitalize">
                                  {formData.departureDate && new Date(formData.departureDate).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="material-symbols-outlined text-brand-green text-sm font-black">schedule</span>
                                <span className="text-sm font-black">{formData.departureTime}</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="material-symbols-outlined text-brand-green text-sm font-black">group</span>
                                <span className="text-sm font-black">{formData.availableSeats} places</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div className="bg-slate-50 rounded-[2rem] p-6 border border-slate-100 flex flex-col gap-2">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Gains Brut Estimés</p>
                            <p className="text-3xl font-black text-slate-900">{(formData.pricePerSeat || 0) * (formData.availableSeats || 0)} <span className="text-sm text-slate-400 ml-1">DZD</span></p>
                          </div>
                          <div className="bg-slate-50 rounded-[2rem] p-6 border border-slate-100 flex flex-col gap-2">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Frais RohWin</p>
                            <p className="text-3xl font-black text-slate-400">-5<span className="text-sm ml-1">%</span></p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </form>

            {/* Navigation Buttons */}
            <div className="mt-12 pt-10 border-t border-slate-50 flex gap-4">
              {currentStep > 1 && (
                <button
                  onClick={prevStep}
                  type="button"
                  className="w-16 h-16 flex items-center justify-center bg-slate-50 text-slate-400 hover:bg-slate-100 hover:text-slate-900 rounded-2xl transition-all active:scale-95"
                >
                  <span className="material-symbols-outlined font-black">arrow_back</span>
                </button>
              )}

              {currentStep < steps.length ? (
                <button
                  onClick={nextStep}
                  type="button"
                  className="flex-1 h-16 bg-slate-900 text-white rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-2xl shadow-slate-200 hover:bg-brand-green transition-all flex items-center justify-center gap-3 active:scale-[0.98]"
                >
                  Continuer
                  <span className="material-symbols-outlined font-black text-sm">arrow_forward</span>
                </button>
              ) : (
                <button
                  onClick={handleSubmit(onSubmit)}
                  disabled={isSubmitting}
                  type="button"
                  className="flex-1 h-16 bg-brand-green text-white rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-2xl shadow-brand-green/20 hover:scale-[1.01] transition-all flex items-center justify-center gap-3 active:scale-[0.98] disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <span className="w-5 h-5 border-4 border-white border-t-transparent rounded-full animate-spin"></span>
                  ) : (
                    <>
                      <span className="material-symbols-outlined font-black text-sm">rocket_launch</span>
                      Publier l'annonce
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Visualization */}
        <div className="w-full xl:w-[500px] space-y-10">
          <div className="bg-white rounded-[3rem] border border-slate-100 shadow-soft overflow-hidden sticky top-32">
            <div className="h-[400px] relative w-full">
              <TripMap
                fromWilayaId={formData.fromWilayaId}
                toWilayaId={formData.toWilayaId}
                departureTime={formData.departureTime}
                darkMode={false}
              />
              <div className="absolute top-6 left-6 z-10">
                <div className="bg-white/80 backdrop-blur-xl px-4 py-2 rounded-xl border border-white/50 shadow-soft flex items-center gap-3">
                  <div className="w-2 h-2 rounded-full bg-brand-green animate-pulse"></div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-900">Aperçu en direct</span>
                </div>
              </div>
            </div>

            <div className="p-10 space-y-8">
              <div className="flex gap-6 items-start">
                <div className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-200 flex-shrink-0">
                  <span className="material-symbols-outlined font-black">insights</span>
                </div>
                <div>
                  <h4 className="text-sm font-black text-slate-900 uppercase tracking-widest mb-1">Impact Écologique</h4>
                  <p className="text-sm text-slate-500 font-medium leading-relaxed">
                    Chaque trajet partagé réduit l'empreinte carbone de ~15kg par passager.
                  </p>
                </div>
              </div>

              <div className="p-8 bg-green-50 rounded-[2rem] border border-green-100/50">
                <h5 className="text-[10px] font-black text-brand-green uppercase tracking-[0.2em] mb-4">Conseil Pro</h5>
                <p className="text-sm font-bold text-slate-900 leading-relaxed italic">
                  "Les trajets avec une photo de véhicule et une description détaillée trouvent preneur 2x plus vite."
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default PublishTrip;
