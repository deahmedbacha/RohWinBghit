import { useSearchParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { transportApi } from '../../services/api';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useState } from 'react';
import { useAuthStore } from '../../store/authStore';
import toast from 'react-hot-toast';

type PaymentMethodType = 'cash' | 'wallet';

const PAYMENT_METHODS: { id: PaymentMethodType; label: string; desc: string; icon: string; badge?: string }[] = [
  { id: 'cash', label: 'Espèces', desc: 'Paiement au guichet ou à bord', icon: 'payments' },
  { id: 'wallet', label: 'Portefeuille', desc: 'Payer avec le solde de votre compte', icon: 'account_balance_wallet', badge: 'Solde' },
];

const TransportCheckout = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, setUser } = useAuthStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('cash');

  const scheduleId = searchParams.get('scheduleId');
  const seats = Number(searchParams.get('seats') || '1');

  const { data: schedule, isLoading, error } = useQuery({
    queryKey: ['transport-schedule', scheduleId],
    queryFn: async () => {
      const res = await transportApi.getById(scheduleId!);
      return res.data?.data;
    },
    enabled: !!scheduleId,
  });

  const unitPrice = schedule ? parseFloat(schedule.price || 0) : 0;
  const totalPrice = unitPrice * seats;
  const platformFee = Math.round(totalPrice * 0.05);
  const walletBalance = parseFloat((user as any)?.walletBalance || (user as any)?.wallet_balance || '0');

  const typeLabel = schedule?.type === 'train' ? '🚂 Train' : '🚌 Bus';
  const typeIcon = schedule?.type === 'train' ? 'train' : 'directions_bus';

  const handleConfirm = async () => {
    if (!schedule) return;
    setIsSubmitting(true);

    if (paymentMethod === 'wallet' && walletBalance < totalPrice) {
      toast.error('Solde insuffisant pour cette réservation.');
      setIsSubmitting(false);
      return;
    }

    try {
      const res = await transportApi.book({ schedule_id: schedule.id, seats, payment_method: paymentMethod });
      const booking = res.data?.data?.booking;

      if (paymentMethod === 'wallet' && user) {
        const newBal = walletBalance - totalPrice;
        setUser({ ...user, walletBalance: newBal, wallet_balance: newBal } as any);
      }

      toast.success('Réservation confirmée !');
      navigate('/passenger/bookings', { state: { transportBooking: booking } });
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Erreur lors de la réservation');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) return (
    <div className="flex flex-col items-center justify-center p-20 space-y-4 min-h-[50vh]">
      <div className="w-12 h-12 border-4 border-brand-green border-t-transparent rounded-full animate-spin"></div>
      <p className="text-brand-green font-bold uppercase tracking-widest animate-pulse">Chargement du trajet...</p>
    </div>
  );

  if (error || !schedule) return (
    <div className="text-center py-20 bg-white dark:bg-slate-900 rounded-[3rem] border border-slate-100 dark:border-slate-800 max-w-2xl mx-auto shadow-sm">
      <div className="w-20 h-20 bg-red-50 dark:bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-6 text-red-500">
        <span className="material-symbols-outlined text-4xl">error</span>
      </div>
      <p className="text-xl font-extrabold text-slate-900 dark:text-white mb-2">Trajet Introuvable</p>
      <p className="text-slate-500 dark:text-slate-400 mb-8 px-10 text-sm">Ce trajet n'existe pas ou n'est plus disponible.</p>
      <button onClick={() => navigate(-1)} className="bg-brand-green text-white px-8 py-3 rounded-full font-bold text-xs uppercase tracking-widest hover:bg-brand-dark transition-all shadow-xl shadow-brand-green/20">Retour</button>
    </div>
  );

  const depDate = new Date(schedule.departure_time);
  const arrDate = schedule.arrival_time ? new Date(schedule.arrival_time) : null;

  return (
    <div className="max-w-5xl mx-auto animate-fade-in-up pb-20 font-sans text-slate-800 dark:text-white transition-colors duration-200">
      <div className="flex items-center justify-between mb-8">
        <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-slate-500 dark:text-slate-400 hover:text-brand-green transition-all font-bold text-xs uppercase tracking-widest group">
          <span className="material-symbols-outlined text-lg group-hover:-translate-x-1 transition-transform">arrow_back</span>
          Retour aux résultats
        </button>
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-brand-green animate-pulse"></span>
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Transaction Sécurisée</span>
        </div>
      </div>

      <div className="grid lg:grid-cols-[1fr,360px] gap-8">
        <div className="space-y-8">
          {/* Booking Summary */}
          <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-100 dark:border-slate-800 p-8 shadow-sm overflow-hidden relative">
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white mb-8 tracking-tight italic">
              Réservez votre <span className="text-brand-green">billet {schedule.type}</span>
            </h1>

            <div className="space-y-10 relative z-10">
              {/* Route */}
              <div className="flex items-stretch gap-6">
                <div className="flex flex-col items-center py-1">
                  <div className="w-4 h-4 rounded-full border-4 border-brand-green bg-white dark:bg-slate-900 shadow-lg shadow-brand-green/20 z-10"></div>
                  <div className="w-0.5 flex-1 bg-gradient-to-b from-brand-green via-brand-green/50 to-transparent my-2"></div>
                  <div className="w-4 h-4 rounded-full border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 z-10"></div>
                </div>
                <div className="flex-1 space-y-8">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">DÉPART</p>
                      <p className="text-xl font-extrabold text-slate-900 dark:text-white italic tracking-tight">{schedule.from_city}</p>
                      {schedule.from_station && <p className="text-xs text-slate-400 mt-1">{schedule.from_station}</p>}
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">{format(depDate, 'EEE d MMM', { locale: fr })}</p>
                      <p className="text-xl font-extrabold text-brand-green italic tracking-tight">{format(depDate, 'HH:mm')}</p>
                    </div>
                  </div>
                  <div className="flex justify-between items-end border-t border-slate-100 dark:border-slate-800 pt-6 mt-2 relative">
                    <div className="absolute top-0 left-12 transform -translate-x-1/2 -translate-y-1/2 bg-white dark:bg-slate-900 px-3 flex items-center gap-1.5 text-slate-400 text-[10px] font-bold uppercase tracking-widest border border-slate-100 dark:border-slate-800 rounded-full py-1">
                      <span className="material-symbols-outlined text-xs">{typeIcon}</span>
                      {schedule.duration_minutes ? `${Math.floor(schedule.duration_minutes / 60)}h ${schedule.duration_minutes % 60}min` : 'Trajet direct'}
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 mt-4">ARRIVÉE</p>
                      <p className="text-xl font-extrabold text-slate-900 dark:text-white italic tracking-tight">{schedule.to_city}</p>
                      {schedule.to_station && <p className="text-xs text-slate-400 mt-1">{schedule.to_station}</p>}
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 mt-4">{arrDate ? format(arrDate, 'EEE d MMM', { locale: fr }) : ''}</p>
                      <p className="text-xl font-extrabold text-slate-900 dark:text-white italic tracking-tight">{arrDate ? format(arrDate, 'HH:mm') : '--:--'}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Info row */}
              <div className="grid grid-cols-3 gap-6 pt-6 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">PASSAGERS</p>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-brand-green/10 rounded-xl flex items-center justify-center">
                      <span className="material-symbols-outlined text-brand-green">group</span>
                    </div>
                    <span className="text-lg font-extrabold italic">{seats} {seats > 1 ? 'places' : 'place'}</span>
                  </div>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">COMPAGNIE</p>
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${schedule.type === 'train' ? 'bg-blue-500/10' : 'bg-orange-500/10'}`}>
                      <span className={`material-symbols-outlined ${schedule.type === 'train' ? 'text-blue-500' : 'text-orange-500'}`}>{typeIcon}</span>
                    </div>
                    <span className="text-sm font-bold">{schedule.company_name || 'N/A'}</span>
                  </div>
                </div>
                {schedule.train_class && (
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">CLASSE</p>
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-purple-500/10 rounded-xl flex items-center justify-center">
                        <span className="material-symbols-outlined text-purple-500">airline_seat_recline_extra</span>
                      </div>
                      <span className="text-sm font-bold">{schedule.train_class === '1ere' ? '1ère Classe' : '2ème Classe'}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Payment Methods */}
          <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-100 dark:border-slate-800 p-8 shadow-sm">
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white mb-6 italic uppercase tracking-tight">Mode de <span className="text-brand-green">paiement</span></h3>
            <div className="grid gap-4">
              {PAYMENT_METHODS.map(method => {
                const isWallet = method.id === 'wallet';
                const disabled = isWallet && walletBalance < totalPrice;
                return (
                  <button key={method.id} onClick={() => setPaymentMethod(method.id)} disabled={disabled}
                    className={`flex items-center gap-5 p-5 rounded-[1.5rem] border-2 transition-all text-left relative overflow-hidden group
                      ${disabled ? 'opacity-50 cursor-not-allowed grayscale' : ''}
                      ${paymentMethod === method.id ? 'bg-brand-green border-brand-green' : 'bg-slate-50 dark:bg-slate-900/50 border-transparent hover:border-slate-200 dark:hover:border-slate-700'}`}>
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all shrink-0 shadow-sm ${paymentMethod === method.id ? 'bg-white text-brand-green' : 'bg-white dark:bg-slate-800 text-slate-500 border border-slate-100 dark:border-slate-700'}`}>
                      <span className="material-symbols-outlined font-black">{method.icon}</span>
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className={`font-black uppercase text-[11px] tracking-widest ${paymentMethod === method.id ? 'text-white' : 'text-slate-900 dark:text-white'}`}>{method.label}</p>
                        {isWallet && <span className={`px-2 py-0.5 rounded-md text-[9px] font-black ${paymentMethod === method.id ? 'bg-white/20 text-white' : 'bg-brand-green/10 text-brand-green'}`}>{walletBalance.toLocaleString()} DZD</span>}
                      </div>
                      <p className={`text-[10px] font-bold mt-1 ${paymentMethod === method.id ? 'text-white/80' : 'text-slate-500'}`}>{disabled ? 'Solde insuffisant' : method.desc}</p>
                    </div>
                    {paymentMethod === method.id && <span className="material-symbols-outlined text-white font-black shrink-0">check_circle</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sidebar Summary */}
        <aside className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
            <div className="bg-brand-green p-8 text-center relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2"></div>
              <span className="relative z-10 text-[10px] font-bold text-white/80 uppercase tracking-[0.2em] mb-2 block">PRIX TOTAL</span>
              <span className="relative z-10 text-4xl font-extrabold text-white tracking-tight italic">
                {totalPrice.toLocaleString()} <span className="text-sm font-bold uppercase tracking-widest not-italic">DA</span>
              </span>
            </div>
            <div className="p-8 space-y-5">
              <div className="flex justify-between items-center text-[11px] font-bold uppercase tracking-widest">
                <span className="text-slate-500">Prix par place</span>
                <span className="text-slate-900 dark:text-white">{unitPrice.toLocaleString()} DA</span>
              </div>
              <div className="flex justify-between items-center text-[11px] font-bold uppercase tracking-widest">
                <span className="text-slate-500">Passagers</span>
                <span className="text-slate-900 dark:text-white">× {seats}</span>
              </div>
              <div className="flex justify-between items-center text-[11px] font-bold uppercase tracking-widest">
                <span className="text-slate-500">Frais de service (5%)</span>
                <span className="text-slate-500">{platformFee.toLocaleString()} DA</span>
              </div>
              <div className="flex justify-between items-center text-[11px] font-bold uppercase tracking-widest pt-5 border-t border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">Total</span>
                <span className="text-slate-900 dark:text-white">{totalPrice.toLocaleString()} DA</span>
              </div>

              <button onClick={handleConfirm} disabled={isSubmitting || (paymentMethod === 'wallet' && walletBalance < totalPrice)}
                className="w-full py-4 mt-4 bg-brand-green text-white rounded-xl font-bold text-xs uppercase tracking-[0.2em] hover:scale-[1.02] active:scale-95 transition-all shadow-lg shadow-brand-green/20 disabled:opacity-50 disabled:grayscale disabled:hover:scale-100">
                {isSubmitting ? 'Traitement...' : 'Confirmer la réservation'}
              </button>
            </div>
          </div>

          {/* Security */}
          <div className="bg-brand-green/5 dark:bg-brand-green/10 rounded-[1.5rem] p-6 border border-brand-green/10 dark:border-brand-green/20">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 bg-brand-green/10 rounded-xl flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-brand-green font-black">verified_user</span>
              </div>
              <div>
                <p className="text-[10px] font-bold text-brand-green uppercase tracking-[0.2em] mb-1">Billet Électronique</p>
                <p className="text-[10px] text-brand-green/80 font-bold leading-relaxed">
                  Un QR code vous sera remis après confirmation. Présentez-le au contrôleur ou au guichet.
                </p>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default TransportCheckout;
