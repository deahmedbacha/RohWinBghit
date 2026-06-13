import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { bookingsApi, paymentsApi, authApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Badge } from '../../components/common/Badge';
import { cn } from '@/utils/cn';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const Payments: React.FC = () => {
    const queryClient = useQueryClient();
    const { data: bookingsData, isLoading } = useQuery({
        queryKey: ['my-spending'],
        queryFn: async () => {
            const response = await bookingsApi.getMyBookings();
            return response.data.data;
        }
    });

    const { user, updateUser } = useAuthStore();

    // Fetch the real latest user profile to ensure balance is accurate
    const { data: userData } = useQuery({
        queryKey: ['my-profile'],
        queryFn: async () => {
            const response = await authApi.me();
            updateUser(response.data.data.user);
            return response.data.data.user;
        }
    });

    const [isRechargeOpen, setIsRechargeOpen] = useState(false);
    const [rechargeAmount, setRechargeAmount] = useState<number | ''>(2000);
    const [paymentMethod, setPaymentMethod] = useState<'edahabia' | 'cib' | 'giftcard'>('edahabia');
    const [giftCode, setGiftCode] = useState('');
    const [isProcessing, setIsProcessing] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    // Prioritize the global Zustand store (which we update instantly) over the temporarily stale React Query data
    const activeBalance = user?.walletBalance ?? userData?.walletBalance ?? 0;

    const bookings = bookingsData || [];
    const totalSpent = bookings.reduce((acc: number, b: any) => acc + (parseFloat(b.totalPrice) || 0), 0);
    const lastTripPrice = parseFloat(bookings[0]?.totalPrice) || 0;

    const stats = [
        { label: 'Dépenses totales', value: totalSpent.toLocaleString(), unit: 'DZD', icon: 'payments', color: 'green' },
        { label: 'Dernier trajet', value: lastTripPrice.toLocaleString(), unit: 'DZD', icon: 'history', color: 'blue' },
        { label: 'Réservations', value: bookings.length, icon: 'confirmation_number', color: 'orange' },
    ];

    const handleRecharge = async () => {
        setErrorMsg('');
        if (paymentMethod === 'giftcard') {
            if (!giftCode) {
                setErrorMsg('Veuillez entrer un code de carte cadeau.');
                return;
            }
            setIsProcessing(true);
            try {
                const res = await paymentsApi.redeemGiftCard(giftCode);
                const newBalance = res.data?.data?.newBalance;
                if (typeof newBalance !== 'undefined') {
                    updateUser({ walletBalance: newBalance });
                }
                // Refetch the profile explicitly from backend
                queryClient.invalidateQueries({ queryKey: ['my-profile'] });
                
                setIsRechargeOpen(false);
                setGiftCode('');
            } catch (err: any) {
                console.error(err);
                setErrorMsg(err.response?.data?.message || 'Code invalide ou expiré.');
            } finally {
                setIsProcessing(false);
            }
        } else {
            if (!rechargeAmount || Number(rechargeAmount) <= 0) return;
            setIsProcessing(true);
            try {
                const res = await paymentsApi.createChargilyCheckout({
                    purpose: 'wallet_recharge',
                    paymentMethod,
                    amount: Number(rechargeAmount),
                });
                const checkoutUrl = res.data?.data?.checkoutUrl || res.data?.checkoutUrl;
                if (!checkoutUrl) throw new Error('URL de paiement manquante');
                window.location.href = checkoutUrl;
            } catch (err: any) {
                console.error(err);
                setErrorMsg(err.response?.data?.message || 'Erreur lors de la création du paiement');
                setIsProcessing(false);
            }
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-slate-900 pb-20 transition-colors duration-200">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-16">
                
                {/* Header */}
                <div className="mb-8">
                    <h1 className="text-3xl font-black text-gray-900 dark:text-white tracking-tight mb-2">
                        Paiements
                    </h1>
                    <p className="text-gray-500 dark:text-slate-400 text-base">
                        Gérez votre solde et consultez l'historique de vos dépenses.
                    </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-10">
                    {/* Wallet Card */}
                    <div className="bg-slate-900 dark:bg-slate-800 rounded-2xl p-8 text-white shadow-xl relative overflow-hidden flex flex-col justify-between min-h-[220px]">
                        {/* Decorative background glow */}
                        <div className="absolute -top-24 -right-24 w-64 h-64 bg-brand-green/30 blur-3xl rounded-full pointer-events-none"></div>
                        <div className="absolute -bottom-24 -left-24 w-64 h-64 bg-blue-500/20 blur-3xl rounded-full pointer-events-none"></div>
                        
                        <div className="relative z-10">
                            <div className="flex items-center gap-2 mb-2 text-white/70">
                                <span className="material-symbols-outlined text-sm">account_balance_wallet</span>
                                <span className="text-xs font-bold uppercase tracking-wider">Solde Actuel</span>
                            </div>
                            <h2 className="text-4xl font-black tracking-tight">{activeBalance.toLocaleString()} <span className="text-lg font-bold text-white/50 ml-1">DZD</span></h2>
                        </div>
                        
                        <div className="relative z-10 mt-8">
                            <button 
                                onClick={() => setIsRechargeOpen(true)}
                                className="w-full bg-brand-green hover:bg-brand-dark text-white py-3.5 rounded-xl font-bold text-sm transition-colors flex items-center justify-center gap-2 shadow-lg shadow-brand-green/20"
                            >
                                <span className="material-symbols-outlined text-base">add_circle</span>
                                Recharger
                            </button>
                        </div>
                    </div>

                    {/* Stats Grid */}
                    <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
                        {stats.map((stat, i) => (
                            <div key={i} className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm flex flex-col justify-between">
                                <div className={cn(
                                    "w-10 h-10 rounded-xl flex items-center justify-center mb-4",
                                    stat.color === 'green' ? "bg-green-50 dark:bg-brand-green/10 text-brand-green" :
                                        stat.color === 'blue' ? "bg-blue-50 dark:bg-blue-900/30 text-blue-500 dark:text-blue-400" : "bg-orange-50 dark:bg-orange-900/30 text-orange-500 dark:text-orange-400"
                                )}>
                                    <span className="material-symbols-outlined text-xl">{stat.icon}</span>
                                </div>
                                <div>
                                    <p className="text-xs font-semibold text-gray-500 dark:text-slate-400 mb-1">{stat.label}</p>
                                    <h3 className="text-2xl font-bold text-gray-900 dark:text-white">
                                        {stat.value} {stat.unit && <span className="text-sm font-medium text-gray-400 dark:text-slate-500 ml-1">{stat.unit}</span>}
                                    </h3>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Transactions */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm overflow-hidden">
                    <div className="px-6 py-5 border-b border-gray-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                            <h2 className="text-lg font-bold text-gray-900 dark:text-white">Dernières transactions</h2>
                            <p className="text-sm text-gray-500 dark:text-slate-400">Historique complet de vos voyages payés</p>
                        </div>
                        <button
                            onClick={() => {
                                if (!bookings || bookings.length === 0) return;

                                const doc = new jsPDF();
                                const pageWidth = doc.internal.pageSize.getWidth();
                                const brandGreen: [number, number, number] = [22, 163, 74];
                                const darkText: [number, number, number] = [15, 23, 42];
                                const mutedText: [number, number, number] = [100, 116, 139];

                                // ── Header band ──
                                doc.setFillColor(...brandGreen);
                                doc.rect(0, 0, pageWidth, 38, 'F');

                                // App name
                                doc.setTextColor(255, 255, 255);
                                doc.setFontSize(20);
                                doc.setFont('helvetica', 'bold');
                                doc.text('RohWinBghit', 14, 16);

                                // Subtitle
                                doc.setFontSize(9);
                                doc.setFont('helvetica', 'normal');
                                doc.text('Releve de transactions', 14, 23);

                                // Date generated (right side)
                                doc.setFontSize(8);
                                doc.text(`Genere le ${format(new Date(), 'dd MMMM yyyy, HH:mm', { locale: fr })}`, pageWidth - 14, 16, { align: 'right' });

                                // User info
                                const fullName = user?.firstName && user?.lastName ? `${user.firstName} ${user.lastName}` : 'Utilisateur';
                                doc.text(fullName, pageWidth - 14, 23, { align: 'right' });

                                // Balance badge
                                doc.setFontSize(10);
                                doc.setFont('helvetica', 'bold');
                                doc.text(`Solde: ${activeBalance.toLocaleString()} DZD`, pageWidth - 14, 32, { align: 'right' });

                                // ── Summary cards row ──
                                let yPos = 48;
                                doc.setFillColor(248, 250, 252);
                                doc.roundedRect(14, yPos, (pageWidth - 38) / 3, 22, 3, 3, 'F');
                                doc.roundedRect(14 + (pageWidth - 38) / 3 + 5, yPos, (pageWidth - 38) / 3, 22, 3, 3, 'F');
                                doc.roundedRect(14 + ((pageWidth - 38) / 3 + 5) * 2, yPos, (pageWidth - 38) / 3, 22, 3, 3, 'F');

                                const cardW = (pageWidth - 38) / 3;
                                const summaryItems = [
                                    { label: 'Depenses totales', value: `${totalSpent.toLocaleString()} DZD` },
                                    { label: 'Dernier trajet', value: `${lastTripPrice.toLocaleString()} DZD` },
                                    { label: 'Reservations', value: `${bookings.length}` },
                                ];
                                summaryItems.forEach((item, i) => {
                                    const x = 14 + (cardW + 5) * i;
                                    doc.setFontSize(7);
                                    doc.setFont('helvetica', 'normal');
                                    doc.setTextColor(...mutedText);
                                    doc.text(item.label.toUpperCase(), x + 8, yPos + 9);
                                    doc.setFontSize(12);
                                    doc.setFont('helvetica', 'bold');
                                    doc.setTextColor(...darkText);
                                    doc.text(item.value, x + 8, yPos + 17);
                                });

                                yPos += 30;

                                // ── Section title ──
                                doc.setFontSize(12);
                                doc.setFont('helvetica', 'bold');
                                doc.setTextColor(...darkText);
                                doc.text('Historique des transactions', 14, yPos);
                                yPos += 6;

                                // ── Table ──
                                const tableRows = bookings.map((b: any) => [
                                    `TRX-${(b.id || '').substring(0, 8).toUpperCase()}`,
                                    `${b.trip?.from?.city || '---'}  >  ${b.trip?.to?.city || '---'}`,
                                    b.createdAt ? format(new Date(b.createdAt), 'dd/MM/yyyy HH:mm', { locale: fr }) : '--',
                                    `-${parseFloat(b.totalPrice || 0).toLocaleString()} DZD`,
                                    b.status === 'confirmed' ? 'Paye' : 'En attente',
                                ]);

                                autoTable(doc, {
                                    startY: yPos,
                                    head: [['Ref.', 'Trajet', 'Date', 'Montant', 'Statut']],
                                    body: tableRows,
                                    margin: { left: 14, right: 14 },
                                    styles: {
                                        fontSize: 8.5,
                                        cellPadding: 5,
                                        lineWidth: 0,
                                        textColor: darkText,
                                    },
                                    headStyles: {
                                        fillColor: [241, 245, 249],
                                        textColor: mutedText,
                                        fontStyle: 'bold',
                                        fontSize: 7.5,
                                    },
                                    alternateRowStyles: {
                                        fillColor: [249, 250, 251],
                                    },
                                    columnStyles: {
                                        0: { cellWidth: 30, fontStyle: 'bold', fontSize: 7.5, textColor: mutedText },
                                        3: { halign: 'right', fontStyle: 'bold' },
                                        4: { halign: 'center' },
                                    },
                                    didParseCell: (data: any) => {
                                        if (data.column.index === 4 && data.section === 'body') {
                                            if (data.cell.raw === 'Paye') {
                                                data.cell.styles.textColor = brandGreen;
                                                data.cell.styles.fontStyle = 'bold';
                                            } else {
                                                data.cell.styles.textColor = [234, 88, 12];
                                                data.cell.styles.fontStyle = 'bold';
                                            }
                                        }
                                    },
                                });

                                // ── Footer ──
                                const finalY = (doc as any).lastAutoTable?.finalY || yPos + 40;
                                doc.setDrawColor(226, 232, 240);
                                doc.line(14, finalY + 6, pageWidth - 14, finalY + 6);
                                doc.setFontSize(7);
                                doc.setFont('helvetica', 'normal');
                                doc.setTextColor(...mutedText);
                                doc.text('Ce document est genere automatiquement par RohWinBghit. Il ne constitue pas une facture officielle.', 14, finalY + 13);
                                doc.text(`rohwinbghit.com`, pageWidth - 14, finalY + 13, { align: 'right' });

                                doc.save(`releve_transactions_${format(new Date(), 'yyyy-MM-dd')}.pdf`);
                            }}
                            className="px-4 py-2 bg-gray-50 dark:bg-slate-800/50 text-gray-600 dark:text-slate-300 rounded-lg text-sm font-medium hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-2 w-fit"
                        >
                            <span className="material-symbols-outlined text-sm">picture_as_pdf</span>
                            Exporter PDF
                        </button>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse min-w-[600px]">
                            <thead>
                                <tr className="bg-gray-50/50 dark:bg-slate-800/30 text-gray-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
                                    <th className="px-6 py-4 whitespace-nowrap">Détails du Trajet</th>
                                    <th className="px-6 py-4 whitespace-nowrap">Date</th>
                                    <th className="px-6 py-4 whitespace-nowrap text-right">Montant</th>
                                    <th className="px-6 py-4 whitespace-nowrap text-center">Statut</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50 dark:divide-slate-800/50">
                                {isLoading ? (
                                    [1, 2, 3, 4].map(i => (
                                        <tr key={i} className="animate-pulse">
                                            <td colSpan={4} className="px-6 py-6"><div className="h-4 bg-gray-50 dark:bg-slate-800 rounded-full w-full"></div></td>
                                        </tr>
                                    ))
                                ) : bookings.length > 0 ? (
                                    bookings.map((booking: any) => (
                                        <tr key={booking.id} className="hover:bg-gray-50/50 dark:hover:bg-slate-800/30 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400">
                                                        <span className="material-symbols-outlined text-lg">route</span>
                                                    </div>
                                                    <div>
                                                        <p className="text-sm font-bold text-gray-900 dark:text-white">
                                                            {booking.trip?.from?.city || '---'} <span className="text-gray-300 dark:text-slate-600 mx-1">→</span> {booking.trip?.to?.city || '---'}
                                                        </p>
                                                        <p className="text-[11px] font-bold text-gray-400 dark:text-slate-500 mt-0.5">TRX-{(booking.id || '').substring(0, 8).toUpperCase()}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <p className="text-sm font-semibold text-gray-700 dark:text-slate-300">
                                                    {booking.createdAt ? format(new Date(booking.createdAt), 'dd MMM yyyy', { locale: fr }) : '--'}
                                                </p>
                                                <p className="text-[11px] font-bold text-gray-400 dark:text-slate-500 mt-0.5">
                                                    {booking.createdAt ? format(new Date(booking.createdAt), 'HH:mm') : '--'}
                                                </p>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <p className="text-sm font-black text-gray-900 dark:text-white">
                                                    -{parseFloat(booking.totalPrice || 0).toLocaleString()} <span className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase ml-0.5">DZD</span>
                                                </p>
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <div className="flex items-center justify-center">
                                                    <Badge variant={booking.status === 'confirmed' ? 'primary' : 'gray'} className={cn(
                                                        "text-[10px] font-bold px-2.5 py-1",
                                                        booking.status === 'confirmed' ? "bg-green-50 text-brand-green border-green-100 dark:border-brand-green/20 dark:bg-brand-green/10" : "bg-orange-50 text-orange-600 border-orange-100 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400"
                                                    )}>
                                                        {booking.status === 'confirmed' ? 'Payé' : 'En attente'}
                                                    </Badge>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan={4} className="px-6 py-16 text-center">
                                            <div className="inline-flex flex-col items-center">
                                                <div className="w-16 h-16 bg-gray-50 dark:bg-slate-800 rounded-full flex items-center justify-center mb-4">
                                                    <span className="material-symbols-outlined text-gray-400 dark:text-slate-500 text-2xl">receipt_long</span>
                                                </div>
                                                <h3 className="text-base font-bold text-gray-900 dark:text-white">Aucune transaction</h3>
                                                <p className="text-sm text-gray-500 dark:text-slate-400 mt-1">Vous n'avez pas encore effectué de paiements.</p>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Recharge Modal */}
            {isRechargeOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-0">
                    <div className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm" onClick={() => !isProcessing && setIsRechargeOpen(false)}></div>
                    <div className="relative bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                        
                        {/* Modal Header */}
                        <div className="px-6 py-4 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between bg-gray-50/50 dark:bg-slate-800/50">
                            <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                                <span className="material-symbols-outlined text-brand-green">add_card</span>
                                Recharger mon solde
                            </h3>
                            <button 
                                onClick={() => setIsRechargeOpen(false)}
                                disabled={isProcessing}
                                className="w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-800 hover:text-gray-600 dark:hover:text-slate-300 transition-colors disabled:opacity-50"
                            >
                                <span className="material-symbols-outlined text-xl">close</span>
                            </button>
                        </div>

                        {/* Modal Body */}
                        <div className="p-6">
                            {/* Conditional Display Based on Payment Method */}
                            {paymentMethod !== 'giftcard' ? (
                                <div className="mb-6">
                                    <label className="block text-sm font-semibold text-gray-700 dark:text-slate-300 mb-3">Montant à recharger</label>
                                    <div className="grid grid-cols-3 gap-3 mb-4">
                                        {[1000, 2000, 5000].map(amt => (
                                            <button
                                                key={amt}
                                                onClick={() => setRechargeAmount(amt)}
                                                className={cn(
                                                    "py-2.5 rounded-xl text-sm font-bold border transition-all",
                                                    rechargeAmount === amt 
                                                        ? "bg-green-50 dark:bg-brand-green/10 border-brand-green text-brand-green" 
                                                        : "bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700 text-gray-600 dark:text-slate-300 hover:border-brand-green/50 hover:bg-green-50/30"
                                                )}
                                            >
                                                {amt} DA
                                            </button>
                                        ))}
                                    </div>
                                    <div className="relative">
                                        <input 
                                            type="number" 
                                            value={rechargeAmount}
                                            onChange={(e) => setRechargeAmount(e.target.value ? Number(e.target.value) : '')}
                                            placeholder="Autre montant..."
                                            className="w-full pl-4 pr-12 py-3 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-brand-green focus:border-brand-green text-gray-900 dark:text-white font-bold outline-none transition-all"
                                        />
                                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-gray-400">DA</span>
                                    </div>
                                </div>
                            ) : (
                                <div className="mb-6">
                                    <label className="block text-sm font-semibold text-gray-700 dark:text-slate-300 mb-3">Code de la carte cadeau</label>
                                    <input 
                                        type="text" 
                                        value={giftCode}
                                        onChange={(e) => setGiftCode(e.target.value.toUpperCase())}
                                        placeholder="Ex: PROMO-2000DA"
                                        className="w-full px-4 py-3 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-brand-green focus:border-brand-green text-gray-900 dark:text-white font-bold uppercase tracking-wider outline-none transition-all"
                                    />
                                </div>
                            )}

                            {/* Error Message */}
                            {errorMsg && (
                                <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 text-red-600 dark:text-red-400 text-sm font-medium flex items-center gap-2">
                                    <span className="material-symbols-outlined text-base">error</span>
                                    {errorMsg}
                                </div>
                            )}

                            {/* Moyen de paiement */}
                            <div className="mb-8">
                                <label className="block text-sm font-semibold text-gray-700 dark:text-slate-300 mb-3">Moyen de paiement</label>
                                <div className="space-y-3">
                                    <label className={cn(
                                        "flex items-center justify-between p-4 rounded-xl border cursor-pointer transition-all",
                                        paymentMethod === 'edahabia' ? "border-brand-green bg-green-50/50 dark:bg-brand-green/5" : "border-gray-200 dark:border-slate-700 hover:border-gray-300 dark:hover:border-slate-600"
                                    )}>
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-7 bg-[#FFCC00] rounded flex items-center justify-center text-[9px] font-black text-[#0033A0]">
                                                EDAHABIA
                                            </div>
                                            <span className="font-semibold text-gray-900 dark:text-white text-sm">Carte Edahabia</span>
                                        </div>
                                        <div className={cn(
                                            "w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors shadow-sm",
                                            paymentMethod === 'edahabia' ? "border-brand-green" : "border-gray-300 dark:border-slate-600"
                                        )}>
                                            {paymentMethod === 'edahabia' && <div className="w-2.5 h-2.5 bg-brand-green rounded-full shadow-sm"></div>}
                                        </div>
                                        <input type="radio" name="payment" value="edahabia" className="sr-only" checked={paymentMethod === 'edahabia'} onChange={() => setPaymentMethod('edahabia')} />
                                    </label>

                                    <label className={cn(
                                        "flex items-center justify-between p-4 rounded-xl border cursor-pointer transition-all",
                                        paymentMethod === 'cib' ? "border-brand-green bg-green-50/50 dark:bg-brand-green/5" : "border-gray-200 dark:border-slate-700 hover:border-gray-300 dark:hover:border-slate-600"
                                    )}>
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-7 bg-white border border-gray-200 rounded flex items-center justify-center text-[10px] font-black px-1 shadow-sm">
                                                <span className="text-red-600">C</span>
                                                <span className="text-green-600">I</span>
                                                <span className="text-blue-600">B</span>
                                            </div>
                                            <span className="font-semibold text-gray-900 dark:text-white text-sm">Carte CIB</span>
                                        </div>
                                        <div className={cn(
                                            "w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors shadow-sm",
                                            paymentMethod === 'cib' ? "border-brand-green" : "border-gray-300 dark:border-slate-600"
                                        )}>
                                            {paymentMethod === 'cib' && <div className="w-2.5 h-2.5 bg-brand-green rounded-full shadow-sm"></div>}
                                        </div>
                                        <input type="radio" name="payment" value="cib" className="sr-only" checked={paymentMethod === 'cib'} onChange={() => setPaymentMethod('cib')} />
                                    </label>

                                    {/* Gift Card Option */}
                                    <label className={cn(
                                        "flex items-center justify-between p-4 rounded-xl border cursor-pointer transition-all",
                                        paymentMethod === 'giftcard' ? "border-brand-green bg-green-50/50 dark:bg-brand-green/5" : "border-gray-200 dark:border-slate-700 hover:border-gray-300 dark:hover:border-slate-600"
                                    )}>
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-7 bg-purple-100 dark:bg-purple-900/30 rounded flex items-center justify-center text-purple-600 dark:text-purple-400">
                                                <span className="material-symbols-outlined text-lg">redeem</span>
                                            </div>
                                            <span className="font-semibold text-gray-900 dark:text-white text-sm">Code Cadeau</span>
                                        </div>
                                        <div className={cn(
                                            "w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors shadow-sm",
                                            paymentMethod === 'giftcard' ? "border-brand-green" : "border-gray-300 dark:border-slate-600"
                                        )}>
                                            {paymentMethod === 'giftcard' && <div className="w-2.5 h-2.5 bg-brand-green rounded-full shadow-sm"></div>}
                                        </div>
                                        <input type="radio" name="payment" value="giftcard" className="sr-only" checked={paymentMethod === 'giftcard'} onChange={() => setPaymentMethod('giftcard')} />
                                    </label>
                                </div>
                            </div>

                            <button
                                onClick={handleRecharge}
                                disabled={(paymentMethod === 'giftcard' ? !giftCode : !rechargeAmount) || isProcessing}
                                className="w-full bg-brand-green hover:bg-brand-dark text-white py-3.5 rounded-xl font-bold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-brand-green/20"
                            >
                                {isProcessing ? (
                                    <>
                                        <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                                        Traitement en cours...
                                    </>
                                ) : (
                                    <>
                                        {paymentMethod === 'giftcard' ? 'Vérifier et activer le code' : `Sécuriser le paiement ${rechargeAmount ? `(${rechargeAmount} DA)` : ''}`}
                                        <span className="material-symbols-outlined text-base">{paymentMethod === 'giftcard' ? 'verified' : 'lock'}</span>
                                    </>
                                )}
                            </button>
                            <p className="text-center text-[11px] font-semibold text-gray-400 dark:text-slate-500 mt-4 flex items-center justify-center gap-1.5 uppercase tracking-wide">
                                <span className="material-symbols-outlined text-[14px]">shield</span>
                                Vos informations sont cryptées
                            </p>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Payments;
