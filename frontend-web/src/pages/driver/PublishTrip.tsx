import { useState, useRef, useEffect } from 'react'
import { resolveMediaUrl } from '../../utils/media'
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
  { id: 1, title: 'Itinéraire', icon: 'explore', desc: 'D\'où partez-vous ?' },
  { id: 2, title: 'Planning', icon: 'event_repeat', desc: 'Quand et combien ?' },
  { id: 3, title: 'Confort', icon: 'settings_input_composite', desc: 'Options & Véhicule' },
  { id: 4, title: 'Revue', icon: 'verified', desc: 'Vérifiez tout' },
]

const WilayaSelectCustom: React.FC<{
  value: number | undefined;
  onChange: (code: number) => void;
  wilayas: any[];
  error?: boolean;
}> = ({ value, onChange, wilayas, error }) => {
  const [isOpen, setIsOpen] = useState(false)
  const [search, setSearch] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const selectedWilaya = wilayas?.find(w => w.code === value)

  const filtered = wilayas?.filter(w =>
    w.name.toLowerCase().includes(search.toLowerCase()) ||
    w.code.toString().includes(search)
  ) || []

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false)
        setSearch('')
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  return (
    <div ref={containerRef} className="relative w-full md:w-[220px]">
      <div
        onClick={() => {
          setIsOpen(!isOpen)
          if (!isOpen) setTimeout(() => inputRef.current?.focus(), 100)
        }}
        className={cn(
          "w-full bg-white border rounded-2xl py-5 px-6 font-black text-slate-900 transition-all cursor-pointer flex items-center justify-between group",
          isOpen ? "border-brand-green ring-4 ring-brand-green/5 shadow-lg" : "border-slate-100 hover:border-brand-green/30",
          error && !isOpen && "border-red-500 bg-red-50/30"
        )}
      >
        <div className="flex items-center gap-3 overflow-hidden">
          {selectedWilaya ? (
            <>
              <span className="flex-shrink-0 w-6 h-6 rounded-lg bg-slate-900 text-white text-[10px] flex items-center justify-center font-bold">
                {selectedWilaya.code < 10 ? `0${selectedWilaya.code}` : selectedWilaya.code}
              </span>
              <span className="truncate text-base">{selectedWilaya.name}</span>
            </>
          ) : (
            <span className="text-slate-300 font-medium">Wilaya</span>
          )}
        </div>
        <span className={cn(
          "material-symbols-outlined text-slate-300 transition-transform duration-500",
          isOpen ? "rotate-180 text-brand-green" : ""
        )}>
          expand_more
        </span>
      </div>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            className="absolute top-full left-0 right-0 mt-3 bg-white rounded-[2rem] shadow-[0_30px_60px_-15px_rgba(0,0,0,0.15)] border border-slate-100 z-[100] overflow-hidden min-w-[280px]"
          >
            <div className="p-4 border-b border-slate-50">
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 material-symbols-outlined text-slate-400 text-lg">search</span>
                <input
                  ref={inputRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Rechercher..."
                  className="w-full bg-slate-50 border-none rounded-xl py-3 pl-12 pr-4 font-bold text-slate-900 focus:ring-0 outline-none text-sm"
                />
              </div>
            </div>
            <div className="max-h-[300px] overflow-y-auto custom-scrollbar p-2">
              {filtered.length > 0 ? (
                filtered.map((w: any) => (
                  <button
                    key={w.code}
                    type="button"
                    onClick={() => {
                      onChange(w.code)
                      setIsOpen(false)
                      setSearch('')
                    }}
                    className={cn(
                      "w-full flex items-center gap-4 px-4 py-3 rounded-2xl text-left transition-all group",
                      value === w.code ? "bg-brand-green text-white shadow-lg shadow-brand-green/20" : "hover:bg-slate-50"
                    )}
                  >
                    <span className={cn(
                      "w-8 h-8 rounded-lg flex items-center justify-center text-xs font-black shrink-0 transition-colors",
                      value === w.code ? "bg-white/20 text-white" : "bg-slate-100 text-slate-400 group-hover:bg-white border group-hover:border-slate-100"
                    )}>
                      {w.code < 10 ? `0${w.code}` : w.code}
                    </span>
                    <span className="font-bold tracking-tight">{w.name}</span>
                    {value === w.code && (
                      <span className="material-symbols-outlined ml-auto text-white">check_circle</span>
                    )}
                  </button>
                ))
              ) : (
                <div className="py-10 text-center">
                  <span className="material-symbols-outlined text-slate-200 text-4xl block mb-2">location_off</span>
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-300">Aucun résultat</p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

const PublishTrip = () => {
  const [currentStep, setCurrentStep] = useState(1)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [mapMetrics, setMapMetrics] = useState({ distance: null as number | null, arrivalTime: null as string | null, duration: null as number | null })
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
      fromWilayaId: 16,
      fromCity: 'Alger',
      availableSeats: 3,
      pricePerSeat: 500,
      luggageAllowed: true,
      smokingAllowed: false,
      petsAllowed: false,
      instantBooking: false,
    },
  })

  const formData = watch()

  const [fromCoords, setFromCoords] = useState<[number, number] | null>(null);
  const [toCoords, setToCoords] = useState<[number, number] | null>(null);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      if (formData.fromCity && formData.fromWilayaId && wilayas) {
        const wilaya = wilayas.find((w: any) => w.code === formData.fromWilayaId);
        if (wilaya) {
          try {
            const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(`${formData.fromCity}, ${wilaya.name}, Algeria`)}&format=json&limit=1`);
            const data = await res.json();
            if (active) {
              if (data && data.length > 0) {
                setFromCoords([parseFloat(data[0].lat), parseFloat(data[0].lon)]);
              } else {
                setFromCoords(WILAYA_COORDS[formData.fromWilayaId] || null);
              }
            }
          } catch (e) {
            if (active) setFromCoords(WILAYA_COORDS[formData.fromWilayaId] || null);
          }
        }
      } else if (formData.fromWilayaId) {
        setFromCoords(WILAYA_COORDS[formData.fromWilayaId] || null);
      }
    }, 800);
    return () => { active = false; clearTimeout(timer); };
  }, [formData.fromCity, formData.fromWilayaId, wilayas]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      if (formData.toCity && formData.toWilayaId && wilayas) {
        const wilaya = wilayas.find((w: any) => w.code === formData.toWilayaId);
        if (wilaya) {
          try {
            const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(`${formData.toCity}, ${wilaya.name}, Algeria`)}&format=json&limit=1`);
            const data = await res.json();
            if (active) {
              if (data && data.length > 0) {
                setToCoords([parseFloat(data[0].lat), parseFloat(data[0].lon)]);
              } else {
                setToCoords(WILAYA_COORDS[formData.toWilayaId] || null);
              }
            }
          } catch (e) {
            if (active) setToCoords(WILAYA_COORDS[formData.toWilayaId] || null);
          }
        }
      } else if (formData.toWilayaId) {
        setToCoords(WILAYA_COORDS[formData.toWilayaId] || null);
      }
    }, 800);
    return () => { active = false; clearTimeout(timer); };
  }, [formData.toCity, formData.toWilayaId, wilayas]);

  const onMetricsChange = (metrics: { distance: number | null, arrivalTime: string | null, duration: number | null }) => {
    setMapMetrics(metrics);
  };

  const handleSwap = () => {
    const from = formData.fromWilayaId;
    const fromCity = formData.fromCity;
    const to = formData.toWilayaId;
    const toCity = formData.toCity;

    setValue('fromWilayaId', to, { shouldValidate: true });
    setValue('fromCity', toCity, { shouldValidate: true });
    setValue('toWilayaId', from, { shouldValidate: true });
    setValue('toCity', fromCity, { shouldValidate: true });
  }

  const onSubmit = async (data: TripFormData) => {
    setIsSubmitting(true)
    try {
      const finalFromCoords = fromCoords || WILAYA_COORDS[data.fromWilayaId];
      const finalToCoords = toCoords || WILAYA_COORDS[data.toWilayaId];

      if (!finalFromCoords || !finalToCoords) {
        throw new Error("Coordonnées de départ ou d'arrivée non trouvées");
      }

      const payload: any = {
        fromWilayaId: data.fromWilayaId,
        toWilayaId: data.toWilayaId,
        fromCity: data.fromCity,
        toCity: data.toCity,
        departureDate: data.departureDate,
        departureTime: data.departureTime,
        availableSeats: data.availableSeats,
        pricePerSeat: data.pricePerSeat,
        vehicleId: data.vehicleId,
        fromLatitude: finalFromCoords[0],
        fromLongitude: finalFromCoords[1],
        toLatitude: finalToCoords[0],
        toLongitude: finalToCoords[1],
        description: data.description,
        luggageAllowed: data.luggageAllowed,
        smokingAllowed: data.smokingAllowed,
        petsAllowed: data.petsAllowed,
        instantBooking: data.instantBooking,
      }

      await tripsApi.create(payload)
      toast.success('Trajet publié ! Préparez-vous à décoller 🚀')
      navigate('/driver/my-trips')
    } catch (error: any) {
      toast.error(error.response?.data?.message || error.message || 'Une erreur est survenue')
    } finally {
      setIsSubmitting(false)
    }
  }

  const nextStep = async () => {
    let fields: (keyof TripFormData)[] = []
    if (currentStep === 1) fields = ['fromWilayaId', 'fromCity', 'toWilayaId', 'toCity']
    if (currentStep === 2) fields = ['departureDate', 'departureTime', 'availableSeats', 'pricePerSeat']
    if (currentStep === 3) fields = ['vehicleId']

    const isValid = await trigger(fields)
    if (isValid) {
      setCurrentStep(currentStep + 1)
    }
  }

  const prevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="max-w-[1600px] mx-auto pb-20 space-y-12 px-6 relative"
    >
      {/* Background Decorative Glows */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-brand-green/10 rounded-full blur-[120px] pointer-events-none"></div>
      <div className="absolute top-1/2 -right-40 w-96 h-96 bg-brand-orange/5 rounded-full blur-[120px] pointer-events-none"></div>

      {/* 1. Header & Ultra-modern Steps Indicator */}
      <div className="space-y-10 relative z-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 bg-slate-900 text-white rounded-full shadow-lg shadow-slate-900/10">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-green animate-pulse"></span>
              <span className="text-[9px] font-bold uppercase tracking-[0.2em]">New Expedition</span>
            </div>
            <h1 className="text-5xl md:text-6xl font-black text-slate-900 tracking-tighter leading-[0.9]">
              Publier un <span className="text-transparent bg-clip-text bg-gradient-to-r from-slate-900 to-slate-500">trajet</span>
            </h1>
            <p className="text-lg text-slate-500 font-medium max-w-xl">Optimisez vos voyages, partagez les frais et créez des liens sur la route.</p>
          </div>

          <div className="bg-white/50 backdrop-blur-md p-1.5 rounded-2xl border border-white/50 shadow-sm flex gap-1">
            {steps.map((step) => {
              const isCompleted = currentStep > step.id;
              const isActive = currentStep === step.id;
              return (
                <div
                  key={step.id}
                  className={cn(
                    "flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-300",
                    isActive ? "bg-white shadow-md text-slate-900" : "text-slate-400"
                  )}
                >
                  <div className={cn(
                    "w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-bold transition-all",
                    isActive ? "bg-slate-900 text-white" : isCompleted ? "bg-brand-green/20 text-brand-green" : "bg-slate-100"
                  )}>
                    {isCompleted ? <span className="material-symbols-outlined text-sm">check</span> : step.id}
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-widest hidden lg:block">{step.title}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 2. Main Content - Symmetrical Sided Duo */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch min-h-[600px] relative z-10">
        {/* Form Section */}
        <div className="flex flex-col h-full group/main">
          <div className="bg-white rounded-3xl p-8 border border-slate-100 shadow-xl relative flex flex-col h-full transition-all duration-500">
            {/* Step Status Line - Refined */}
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-slate-50 overflow-hidden">
              <motion.div
                className="h-full bg-slate-900"
                initial={{ width: '0%' }}
                animate={{ width: `${(currentStep / steps.length) * 100}%` }}
                transition={{ duration: 0.8, ease: "circOut" }}
              />
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="flex-1 flex flex-col overflow-visible">
              <div className="flex-1 overflow-visible">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentStep}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.25 }}
                    className="relative z-10 flex-1 flex flex-col justify-center space-y-12"
                  >
                    {currentStep === 1 && (
                      <div className="space-y-14">
                        <div className="space-y-3">
                          <h2 className="text-3xl font-bold text-slate-900 tracking-tighter">Où allez-vous ?</h2>
                          <p className="text-slate-400 text-lg font-medium">Tracez votre itinéraire en sélectionnant vos étapes.</p>
                        </div>

                        <div className="space-y-12 relative">
                          {/* FROM */}
                          <div className="group space-y-6 bg-white/40 p-8 rounded-[2.5rem] border border-white/60 shadow-sm focus-within:bg-white focus-within:border-slate-900 focus-within:shadow-xl focus-within:shadow-slate-200/50 transition-all duration-500 relative z-30">
                            <label className="flex items-center gap-3 text-[11px] font-bold text-slate-400 uppercase tracking-[0.2em] pl-1">
                              <span className="w-6 h-6 flex items-center justify-center bg-slate-100 rounded-lg text-slate-400 group-focus-within:bg-slate-900 group-focus-within:text-white transition-all duration-500">
                                <span className="material-symbols-outlined text-sm">my_location</span>
                              </span>
                              Point de départ
                            </label>
                            <div className="flex flex-col md:flex-row gap-4">
                              <WilayaSelectCustom
                                wilayas={wilayas || []}
                                value={formData.fromWilayaId}
                                onChange={(code) => setValue('fromWilayaId', code, { shouldValidate: true })}
                                error={!!errors.fromWilayaId}
                              />
                              <input
                                {...register('fromCity')}
                                className="flex-1 bg-white border border-slate-100 rounded-xl py-4 px-6 font-semibold text-slate-900 focus:ring-0 outline-none transition-all placeholder:text-slate-300 text-base"
                                placeholder="Quartier ou lieu précis (ex: Grande Poste)"
                              />
                            </div>
                          </div>

                          {/* SWAP BUTTON */}
                          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20">
                            <button
                              type="button"
                              onClick={handleSwap}
                              className="w-12 h-12 bg-slate-900 text-white rounded-2xl hover:bg-brand-green hover:rotate-180 transition-all duration-700 shadow-[0_12px_24px_-8px_rgba(0,0,0,0.3)] flex items-center justify-center group/swap active:scale-95"
                            >
                              <span className="material-symbols-outlined font-bold text-xl group-hover/swap:scale-110">sync_alt</span>
                            </button>
                          </div>

                          {/* TO */}
                          <div className="group space-y-4 bg-slate-50/50 p-6 rounded-2xl border border-slate-100/50 focus-within:bg-white focus-within:border-brand-green/30 transition-all hover:shadow-md relative z-20">
                            <label className="flex items-center gap-3 text-sm font-semibold text-slate-600 pl-2">
                              <span className="material-symbols-outlined text-sm">location_on</span> Destination finale
                            </label>
                            <div className="flex flex-col md:flex-row gap-4">
                              <WilayaSelectCustom
                                wilayas={wilayas || []}
                                value={formData.toWilayaId}
                                onChange={(code) => setValue('toWilayaId', code, { shouldValidate: true })}
                                error={!!errors.toWilayaId}
                              />
                              <input
                                {...register('toCity')}
                                className="flex-1 bg-white border border-slate-100 rounded-xl py-4 px-6 font-semibold text-slate-900 focus:ring-0 outline-none transition-all placeholder:text-slate-300 text-base"
                                placeholder="Où déposez-vous vos passagers ?"
                              />
                            </div>
                          </div>

                        </div>
                      </div>
                    )}

                    {currentStep === 2 && (
                      <div className="space-y-12">
                        <div className="space-y-4">
                          <h2 className="text-3xl font-bold text-slate-900 tracking-tighter">Détails du voyage</h2>
                          <p className="text-slate-400 text-base font-medium">Fixez vos conditions de voyage.</p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 py-4">
                          <div className="space-y-4 bg-white/40 p-7 rounded-[2rem] border border-white/60 shadow-sm focus-within:shadow-md transition-all">
                            <label className="flex items-center gap-3 text-[11px] font-bold text-slate-400 uppercase tracking-widest pl-1">
                              <span className="material-symbols-outlined text-sm text-brand-green">calendar_today</span> Date de départ
                            </label>
                            <input
                              {...register('departureDate')}
                              type="date"
                              min={new Date().toISOString().split('T')[0]}
                              className="w-full bg-white border border-slate-100 rounded-xl py-4 px-6 font-semibold text-slate-900 outline-none focus:border-brand-green transition-all"
                            />
                          </div>

                          <div className="space-y-4 bg-white/40 p-7 rounded-[2rem] border border-white/60 shadow-sm focus-within:shadow-md transition-all">
                            <label className="flex items-center gap-3 text-[11px] font-bold text-slate-400 uppercase tracking-widest pl-1">
                              <span className="material-symbols-outlined text-sm text-brand-green">schedule</span> Heure précise
                            </label>
                            <input
                              {...register('departureTime')}
                              type="time"
                              className="w-full bg-white border border-slate-100 rounded-xl py-4 px-6 font-semibold text-slate-900 outline-none focus:border-brand-green transition-all"
                            />
                          </div>

                          <div className="space-y-4 bg-white/40 p-7 rounded-[2rem] border border-white/60 shadow-sm focus-within:shadow-md transition-all">
                            <label className="flex items-center gap-3 text-[11px] font-bold text-slate-400 uppercase tracking-widest pl-1">
                              <span className="material-symbols-outlined text-sm text-brand-green">airline_seat_recline_extra</span> Places disponibles
                            </label>
                            <div className="flex items-center justify-between gap-6 px-2">
                              <button
                                type="button"
                                onClick={() => setValue('availableSeats', Math.max(1, (formData.availableSeats || 0) - 1))}
                                className="w-14 h-14 bg-white border border-slate-100 rounded-[1.25rem] flex items-center justify-center hover:bg-slate-900 hover:text-white transition-all shadow-sm"
                              >
                                <span className="material-symbols-outlined">remove</span>
                              </button>
                              <span className="text-3xl font-bold text-slate-900">{formData.availableSeats}</span>
                              <button
                                type="button"
                                onClick={() => setValue('availableSeats', Math.min(8, (formData.availableSeats || 0) + 1))}
                                className="w-14 h-14 bg-white border border-slate-100 rounded-[1.25rem] flex items-center justify-center hover:bg-slate-900 hover:text-white transition-all shadow-sm"
                              >
                                <span className="material-symbols-outlined">add</span>
                              </button>
                            </div>
                          </div>

                          <div className="space-y-4 bg-white/40 p-7 rounded-[2rem] border border-white/60 shadow-sm focus-within:shadow-md transition-all">
                            <label className="flex items-center gap-3 text-[11px] font-bold text-slate-400 uppercase tracking-widest pl-1">
                              <span className="material-symbols-outlined text-sm text-brand-green">payments</span> Prix par passager
                            </label>
                            <div className="relative">
                              <input
                                {...register('pricePerSeat', { valueAsNumber: true })}
                                type="number"
                                className="w-full bg-white border border-slate-100 rounded-xl py-5 pl-6 pr-14 font-bold text-slate-900 outline-none focus:border-brand-green transition-all text-2xl"
                              />
                              <span className="absolute right-6 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-xs">DZD</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {currentStep === 3 && (
                      <div className="space-y-8">
                        <div className="space-y-2">
                          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Votre véhicule & Options</h2>
                        </div>

                        <div className="space-y-10">
                          {/* Vehicle Select */}
                          <div className="space-y-6">
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest pl-2 block">Sélectionnez le véhicule pour ce trajet</label>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                              {vehicles?.map((vehicle: any) => (
                                <button
                                  key={vehicle.id}
                                  type="button"
                                  onClick={() => setValue('vehicleId', vehicle.id)}
                                  className={cn(
                                    "relative p-4 rounded-2xl border-2 transition-all text-left flex items-center gap-4 group",
                                    formData.vehicleId === vehicle.id
                                      ? "bg-slate-950 border-slate-950 text-white shadow-lg scale-[1.01]"
                                      : "bg-white border-slate-100 hover:border-brand-green/20"
                                  )}
                                >
                                  {vehicle.image_url ? (
                                    <img
                                      src={resolveMediaUrl(vehicle.image_url)}
                                      className="w-16 h-16 rounded-xl object-cover shadow-sm bg-slate-100"
                                      alt=""
                                      onError={(e) => {
                                        (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1494976388531-d1058494cdd8?auto=format&fit=crop&q=80&w=200';
                                      }}
                                    />
                                  ) : (
                                    <div className="w-16 h-16 bg-slate-50 rounded-xl flex items-center justify-center text-slate-300">
                                      <span className="material-symbols-outlined text-3xl">directions_car</span>
                                    </div>
                                  )}
                                  <div className="flex-1 min-w-0">
                                    <h4 className="font-bold tracking-tight truncate text-sm">{vehicle.make} {vehicle.model}</h4>
                                    <p className={cn("text-[10px] font-bold uppercase tracking-widest mt-0.5", formData.vehicleId === vehicle.id ? "text-brand-green" : "text-slate-400")}>
                                      {vehicle.licensePlate || vehicle.license_plate_encrypted || '—'}
                                    </p>
                                  </div>
                                  {formData.vehicleId === vehicle.id && (
                                    <div className="ml-auto w-6 h-6 bg-brand-green rounded-full flex items-center justify-center">
                                      <span className="material-symbols-outlined text-white text-[14px]">check</span>
                                    </div>
                                  )}
                                </button>
                              ))}
                              <button
                                type="button"
                                onClick={() => navigate('/driver/vehicles')}
                                className="p-5 rounded-2xl border-2 border-dashed border-slate-200 hover:border-brand-green/30 hover:bg-brand-green/5 transition-all text-slate-400 flex items-center justify-center gap-3"
                              >
                                <span className="material-symbols-outlined">add_circle</span>
                                <span className="text-[10px] font-bold uppercase tracking-widest">Ajouter un véhicule</span>
                              </button>
                            </div>
                          </div>

                          {/* Preferences Toggles */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50/50 p-6 rounded-3xl border border-slate-100">
                            {[
                              { id: 'luggageAllowed', label: 'Bagages autorisés', icon: 'luggage' },
                              { id: 'smokingAllowed', label: 'Fumeurs acceptés', icon: 'smoking_rooms' },
                              { id: 'petsAllowed', label: 'Animaux admis', icon: 'pets' },
                              { id: 'instantBooking', label: 'Réservation instantanée', icon: 'bolt' },
                            ].map((pref: any) => (
                              <button
                                key={pref.id}
                                type="button"
                                onClick={() => setValue(pref.id as any, !formData[pref.id as keyof TripFormData])}
                                className={cn(
                                  "flex items-center justify-between p-5 rounded-2xl transition-all border",
                                  formData[pref.id as keyof TripFormData]
                                    ? "bg-white border-brand-green shadow-lg"
                                    : "bg-white/50 border-slate-100 grayscale opacity-60"
                                )}
                              >
                                <div className="flex items-center gap-4">
                                  <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", formData[pref.id as keyof TripFormData] ? "bg-brand-green/10 text-brand-green" : "bg-slate-100 text-slate-400")}>
                                    <span className="material-symbols-outlined">{pref.icon}</span>
                                  </div>
                                  <span className="text-xs font-black text-slate-900 tracking-tight">{pref.label}</span>
                                </div>
                                <div className={cn("w-12 h-6 rounded-full relative transition-all", formData[pref.id as keyof TripFormData] ? "bg-brand-green" : "bg-slate-200")}>
                                  <div className={cn("absolute top-1 w-4 h-4 bg-white rounded-full transition-all shadow-sm", formData[pref.id as keyof TripFormData] ? "left-7" : "left-1")}></div>
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {currentStep === 4 && (
                      <div className="space-y-12">
                        <div className="space-y-4">
                          <h2 className="text-3xl font-black text-slate-900 tracking-tight">Dernier coup d'œil</h2>
                          <div className="h-1 w-20 bg-brand-green rounded-full"></div>
                        </div>

                        <div className="space-y-8">
                          <div className="bg-slate-950 rounded-[2.5rem] p-10 text-white relative overflow-hidden">
                            <div className="absolute top-0 right-0 w-64 h-64 bg-brand-green/20 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/2"></div>
                            <div className="relative z-10 space-y-8">
                              <div className="flex justify-between items-start">
                                <div className="space-y-2">
                                  <p className="text-[10px] font-black uppercase tracking-widest text-white/40">Trajet</p>
                                  <h3 className="text-3xl font-black tracking-tighter text-white">
                                    {(wilayas as any[])?.find((w: any) => w.code === formData.fromWilayaId)?.name}
                                    <span className="text-brand-green mx-4">→</span>
                                    {(wilayas as any[])?.find((w: any) => w.code === formData.toWilayaId)?.name}
                                  </h3>
                                </div>
                                <div className="text-right">
                                  <p className="text-[10px] font-black uppercase tracking-widest text-white/40">Prix Total</p>
                                  <p className="text-3xl font-black text-brand-green">{formData.pricePerSeat} <span className="text-xs text-white/30">DZD</span></p>
                                </div>
                              </div>
                              <div className="grid grid-cols-2 md:grid-cols-4 gap-6 pt-5 border-t border-white/5">
                                <div>
                                  <p className="text-[9px] font-black uppercase tracking-widest text-white/40 mb-1">Passage</p>
                                  <p className="font-bold text-sm tracking-tight text-white">{mapMetrics.distance || '--'} km</p>
                                </div>
                                <div>
                                  <p className="text-[9px] font-black uppercase tracking-widest text-white/40 mb-1">Départ/Arrivée</p>
                                  <p className="font-bold text-sm tracking-tight text-white">{formData.departureTime} / {mapMetrics.arrivalTime || '--:--'}</p>
                                </div>
                                <div>
                                  <p className="text-[9px] font-black uppercase tracking-widest text-white/40 mb-1">Durée Est.</p>
                                  <p className="font-bold text-sm tracking-tight text-white">{mapMetrics.duration || '--'}h de route</p>
                                </div>
                                <div>
                                  <p className="text-[9px] font-black uppercase tracking-widest text-white/40 mb-1">Places</p>
                                  <p className="font-bold text-sm tracking-tight text-white">{formData.availableSeats} sièges</p>
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="space-y-4">
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest pl-4">Précisions pour les passagers (optionnel)</label>
                            <textarea
                              {...register('description')}
                              className="w-full bg-slate-50 border border-slate-100 rounded-[2rem] p-8 font-medium text-slate-900 outline-none focus:bg-white focus:border-brand-green transition-all h-40 resize-none"
                              placeholder="Ex: Je passe par l'autoroute, j'accepte les petits bagages..."
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Navigation Footer */}
              <div className="flex justify-between items-center pt-8 mt-auto border-t border-slate-100/50">
                {currentStep > 1 ? (
                  <button
                    type="button"
                    onClick={prevStep}
                    className="h-14 px-8 rounded-2xl text-sm font-bold text-slate-400 hover:text-slate-900 hover:bg-slate-50 transition-all flex items-center gap-2 group"
                  >
                    <span className="material-symbols-outlined text-lg group-hover:-translate-x-1 transition-transform">west</span>
                    Précédent
                  </button>
                ) : <div />}

                {currentStep < 4 ? (
                  <button
                    type="button"
                    onClick={nextStep}
                    className="h-14 px-10 bg-slate-900 text-white rounded-2xl text-sm font-bold tracking-wide shadow-[0_16px_32px_-10px_rgba(0,0,0,0.2)] hover:bg-slate-800 hover:scale-[1.02] transform transition-all duration-300 active:scale-95 flex items-center justify-center gap-3 group"
                  >
                    Suivant
                    <span className="material-symbols-outlined text-lg group-hover:translate-x-1 transition-transform">east</span>
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="h-14 px-10 bg-slate-900 text-white rounded-2xl text-sm font-bold tracking-wide shadow-[0_16px_32px_-10px_rgba(0,0,0,0.2)] hover:bg-brand-green hover:scale-[1.02] transform transition-all duration-300 disabled:opacity-50 flex items-center justify-center gap-3 group"
                  >
                    {isSubmitting ? (
                      <span className="w-6 h-6 border-4 border-white/30 border-t-white rounded-full animate-spin"></span>
                    ) : (
                      <>
                        Publier le trajet
                        <span className="material-symbols-outlined text-lg group-hover:translate-x-1 transition-transform">rocket_launch</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>

        {/* Right Sidebar - Full Map Preview matched to Form */}
        {/* Right Sidebar - Rectangular Trip Map */}
        <div className="flex flex-col h-full relative group/map overflow-visible">
          <div className="bg-slate-900 rounded-3xl border border-slate-800 shadow-xl relative overflow-hidden flex-1 h-full min-h-[500px]">
            <TripMap
              currentStep={currentStep}
              fromCoords={fromCoords}
              toCoords={toCoords}
              departureDate={formData.departureDate}
              departureTime={formData.departureTime}
              availableSeats={formData.availableSeats}
              pricePerSeat={formData.pricePerSeat}
              vehicleName={vehicles?.find((v: any) => v.id === formData.vehicleId)?.make}
              darkMode={true}
              onMetricsChange={onMetricsChange}
            />
          </div>
        </div>
      </div>
    </motion.div>
  )
}

export default PublishTrip;
