import { useState } from 'react'
import { motion } from 'framer-motion'
import { useQuery } from '@tanstack/react-query'
import { adminApi } from '../../services/api'

const DriversManagement = () => {
    const [filter, setFilter] = useState<'all' | 'pending' | 'verified' | 'rejected'>('all')

    const { data: users, isLoading } = useQuery({
        queryKey: ['admin-users'],
        queryFn: async () => {
            const response = await adminApi.getUsers()
            return response.data.data
        }
    })

    const drivers = (users || []).filter((u: any) => u.role === 'driver')
    const filtered = filter === 'all' ? drivers
        : filter === 'verified' ? drivers.filter((d: any) => d.is_verified)
            : filter === 'pending' ? drivers.filter((d: any) => !d.is_verified && d.id_document_url)
                : drivers.filter((d: any) => !d.is_verified && !d.id_document_url)

    const tabs = [
        { id: 'all', label: 'Tous', count: drivers.length },
        { id: 'pending', label: 'En attente', count: drivers.filter((d: any) => !d.is_verified && d.id_document_url).length },
        { id: 'verified', label: 'Vérifiés', count: drivers.filter((d: any) => d.is_verified).length },
        { id: 'rejected', label: 'Non soumis', count: drivers.filter((d: any) => !d.is_verified && !d.id_document_url).length },
    ]

    return (
        <div className="space-y-10 font-sans text-slate-800">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                    <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Gestion des Conducteurs</h1>
                    <p className="text-slate-500 text-sm mt-2 font-medium">Vérification d'identité, licences et statut des conducteurs</p>
                </div>
                <div className="flex items-center gap-3 bg-white rounded-2xl p-1.5 border border-slate-100 shadow-sm">
                    {tabs.map((tab) => (
                        <button
                            key={tab.id}
                            onClick={() => setFilter(tab.id as any)}
                            className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all ${filter === tab.id
                                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20'
                                    : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
                                }`}
                        >
                            {tab.label} <span className="ml-1 opacity-70">{tab.count}</span>
                        </button>
                    ))}
                </div>
            </div>

            {/* Drivers Table */}
            <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50 text-slate-400 text-[10px] font-bold uppercase tracking-[0.1em]">
                                <th className="px-8 py-5 pl-10">Conducteur</th>
                                <th className="px-8 py-5">Email</th>
                                <th className="px-8 py-5">Téléphone</th>
                                <th className="px-8 py-5 text-center">Documents</th>
                                <th className="px-8 py-5 text-center">Statut</th>
                                <th className="px-8 py-5">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {isLoading ? (
                                <tr>
                                    <td colSpan={6} className="text-center py-20">
                                        <div className="flex flex-col items-center gap-4">
                                            <div className="w-12 h-12 border-4 border-blue-600/20 border-t-blue-600 rounded-full animate-spin"></div>
                                            <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">Chargement...</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : filtered.length > 0 ? filtered.map((driver: any) => (
                                <tr key={driver.id} className="group hover:bg-slate-50/50 transition-colors">
                                    <td className="px-8 py-5 pl-10">
                                        <div className="flex items-center gap-4">
                                            <img
                                                src={driver.avatar_url || `https://ui-avatars.com/api/?name=${driver.first_name}&background=random&bold=true`}
                                                className="w-10 h-10 rounded-xl object-cover border border-slate-100"
                                                alt=""
                                            />
                                            <div>
                                                <p className="text-sm font-bold text-slate-900 capitalize">{driver.first_name} {driver.last_name}</p>
                                                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">ID: {driver.id}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-8 py-5 text-sm text-slate-600">{driver.email}</td>
                                    <td className="px-8 py-5 text-sm text-slate-600">{driver.phone || '—'}</td>
                                    <td className="px-8 py-5 text-center">
                                        {driver.id_document_url ? (
                                            <span className="inline-flex items-center gap-1 px-3 py-1 bg-green-50 text-green-700 text-[10px] font-bold uppercase tracking-wider rounded-lg border border-green-100">
                                                <span className="material-symbols-outlined text-sm">check_circle</span> Soumis
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1 px-3 py-1 bg-orange-50 text-orange-600 text-[10px] font-bold uppercase tracking-wider rounded-lg border border-orange-100">
                                                <span className="material-symbols-outlined text-sm">pending</span> Manquant
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-8 py-5 text-center">
                                        <span className={`inline-flex items-center px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider border ${driver.is_verified
                                                ? 'bg-green-50 text-green-700 border-green-100'
                                                : 'bg-orange-50 text-orange-600 border-orange-100'
                                            }`}>
                                            {driver.is_verified ? 'Vérifié' : 'Non vérifié'}
                                        </span>
                                    </td>
                                    <td className="px-8 py-5">
                                        <button className="px-4 py-2 bg-blue-50 text-blue-600 rounded-xl text-[10px] font-bold uppercase tracking-wider hover:bg-blue-100 transition-all">
                                            Examiner
                                        </button>
                                    </td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan={6} className="text-center py-20">
                                        <div className="flex flex-col items-center gap-4">
                                            <div className="w-16 h-16 bg-slate-50 rounded-[1.5rem] flex items-center justify-center border border-slate-100">
                                                <span className="material-symbols-outlined text-slate-300 text-3xl">person_off</span>
                                            </div>
                                            <p className="text-slate-500 font-bold text-sm">Aucun conducteur trouvé</p>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    )
}

export default DriversManagement
