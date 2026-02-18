import { useQuery } from '@tanstack/react-query'
import { adminApi } from '../../services/api'

const PaymentsManagement = () => {
    const { data: stats, isLoading } = useQuery({
        queryKey: ['admin-stats'],
        queryFn: async () => {
            const response = await adminApi.getStats()
            return response.data.data
        },
    })

    const revenue = stats?.summary?.revenue || 0

    return (
        <div className="space-y-10 font-sans text-slate-800">
            {/* Header */}
            <div>
                <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Paiements & Revenus</h1>
                <p className="text-slate-500 text-sm mt-2 font-medium">Vue d'ensemble financière de la plateforme</p>
            </div>

            {/* Revenue Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <div className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-20 bg-green-50 blur-3xl rounded-full translate-x-1/2 -translate-y-1/2"></div>
                    <div className="relative z-10">
                        <div className="w-14 h-14 bg-brand-green text-white rounded-2xl flex items-center justify-center shadow-md mb-6">
                            <span className="material-symbols-outlined text-2xl">account_balance</span>
                        </div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2">Chiffre d'Affaires Total</p>
                        <h3 className="text-4xl font-extrabold text-slate-900 tracking-tight">
                            {isLoading ? '...' : revenue.toLocaleString()} <span className="text-sm text-slate-400">DZD</span>
                        </h3>
                        <p className="text-xs text-green-600 font-bold mt-4 flex items-center gap-1">
                            <span className="material-symbols-outlined text-sm">trending_up</span>
                            Basé sur les trajets terminés
                        </p>
                    </div>
                </div>

                <div className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
                    <div className="w-14 h-14 bg-blue-600 text-white rounded-2xl flex items-center justify-center shadow-md mb-6">
                        <span className="material-symbols-outlined text-2xl">receipt</span>
                    </div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2">Transactions</p>
                    <h3 className="text-4xl font-extrabold text-slate-900 tracking-tight">
                        {isLoading ? '...' : stats?.summary?.totalTrips || 0}
                    </h3>
                    <p className="text-xs text-slate-500 font-bold mt-4">Total des trajets traités</p>
                </div>

                <div className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
                    <div className="w-14 h-14 bg-brand-orange text-white rounded-2xl flex items-center justify-center shadow-md mb-6">
                        <span className="material-symbols-outlined text-2xl">price_check</span>
                    </div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2">Prix Moyen</p>
                    <h3 className="text-4xl font-extrabold text-slate-900 tracking-tight">
                        {isLoading ? '...' : stats?.summary?.totalTrips ? Math.round(revenue / stats.summary.totalTrips).toLocaleString() : 0}
                        <span className="text-sm text-slate-400 ml-1">DZD</span>
                    </h3>
                    <p className="text-xs text-slate-500 font-bold mt-4">Par trajet terminé</p>
                </div>
            </div>

            {/* Payment Methods Breakdown */}
            <div className="bg-white rounded-[2.5rem] p-10 border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
                <h3 className="text-xl font-bold text-slate-900 tracking-tight mb-2">Méthodes de Paiement</h3>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-8">Répartition des transactions par méthode</p>

                <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
                    {[
                        { name: 'Espèces', icon: 'payments', percentage: 65, color: 'brand-green' },
                        { name: 'CIB', icon: 'credit_card', percentage: 15, color: 'blue-600' },
                        { name: 'Edahabia', icon: 'account_balance', percentage: 12, color: 'purple-600' },
                        { name: 'Stripe', icon: 'bolt', percentage: 5, color: 'brand-orange' },
                        { name: 'PayPal', icon: 'globe_asia', percentage: 3, color: 'blue-500' },
                    ].map((method, i) => (
                        <div key={i} className="text-center p-6 rounded-2xl bg-slate-50 border border-slate-100 hover:bg-white hover:shadow-md transition-all">
                            <span className={`material-symbols-outlined text-3xl text-${method.color} mb-3 block`}>{method.icon}</span>
                            <p className="font-bold text-lg text-slate-900">{method.percentage}%</p>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">{method.name}</p>
                        </div>
                    ))}
                </div>
            </div>

            {/* Info Banner */}
            <div className="bg-blue-50/50 rounded-[2rem] p-8 border border-blue-100 flex items-center gap-6">
                <div className="w-14 h-14 bg-blue-600 text-white rounded-2xl flex items-center justify-center shadow-lg shadow-blue-600/20 flex-shrink-0">
                    <span className="material-symbols-outlined text-2xl">info</span>
                </div>
                <div>
                    <p className="font-bold text-slate-900">Exports et rapports détaillés</p>
                    <p className="text-xs text-slate-500 mt-1">Les rapports CSV et les analyses avancées seront disponibles dans la prochaine version.</p>
                </div>
            </div>
        </div>
    )
}

export default PaymentsManagement
