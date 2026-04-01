import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminApi } from '../../services/api'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'

const UsersManagement = () => {
    const [searchTerm, setSearchTerm] = useState('')
    const [roleFilter, setRoleFilter] = useState('all')
    const queryClient = useQueryClient()

    const { data: users, isLoading } = useQuery({
        queryKey: ['admin-users', searchTerm, roleFilter],
        queryFn: async () => {
            const response = await adminApi.getUsers({
                query: searchTerm || undefined,
                role: roleFilter === 'all' ? undefined : roleFilter
            })
            return response.data.data
        },
    })

    const updateRoleMutation = useMutation({
        mutationFn: ({ id, role }: { id: string; role: string }) => adminApi.updateUserRole(id, role),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['admin-users'] })
            toast.success('Rôle mis à jour')
        }
    })

    const verifyUserMutation = useMutation({
        mutationFn: (id: string) => adminApi.verifyUser(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['admin-users'] })
            toast.success('Utilisateur vérifié')
        }
    })

    const toggleActiveMutation = useMutation({
        mutationFn: (id: string) => adminApi.toggleUserActive(id),
        onSuccess: (res) => {
            queryClient.invalidateQueries({ queryKey: ['admin-users'] })
            toast.success(res.data?.message || 'Statut mis à jour')
        },
        onError: () => toast.error('Échec de la mise à jour'),
    })

    const getRoleBadgeStyles = (role: string) => {
        switch (role) {
            case 'admin': return 'bg-purple-50 text-purple-600 border-purple-100'
            case 'driver': return 'bg-blue-50 text-blue-600 border-blue-100'
            default: return 'bg-green-50 text-brand-green border-green-100'
        }
    }

    const getRoleIcon = (role: string) => {
        switch (role) {
            case 'admin': return 'shield'
            case 'driver': return 'directions_car'
            default: return 'person'
        }
    }

    return (
        <div className="space-y-10 font-sans text-slate-800">
            {/* Header / Tools Section */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
                <div>
                    <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
                        Gestion des <span className="text-brand-green">Utilisateurs</span>
                    </h1>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-2">Contrôle global des comptes et privilèges</p>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                    <div className="relative group">
                        <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-brand-green transition-colors">search</span>
                        <input
                            type="text"
                            placeholder="Recherche par Nom / Email..."
                            className="pl-12 pr-6 py-3 bg-white border border-slate-200 rounded-xl focus:border-brand-green/30 focus:ring-4 focus:ring-brand-green/10 outline-none transition-all w-72 text-xs font-bold uppercase tracking-wide text-slate-900 placeholder:text-slate-400"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>

                    <div className="relative group">
                        <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">filter_alt</span>
                        <select
                            className="pl-12 pr-10 py-3 bg-white border border-slate-200 rounded-xl focus:border-brand-green/30 outline-none transition-all text-xs font-bold uppercase tracking-wide text-slate-900 appearance-none cursor-pointer hover:border-brand-green/30"
                            value={roleFilter}
                            onChange={(e) => setRoleFilter(e.target.value)}
                        >
                            <option value="all">Tous les rôles</option>
                            <option value="passenger">Passagers</option>
                            <option value="driver">Conducteurs</option>
                            <option value="admin">Administrateurs</option>
                        </select>
                        <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none text-sm">expand_more</span>
                    </div>
                </div>
            </div>

            {/* Table Area */}
            <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden">
                {isLoading ? (
                    <div className="flex flex-col items-center justify-center py-40 gap-6">
                        <span className="material-symbols-outlined text-4xl text-brand-green animate-spin">progress_activity</span>
                        <p className="text-[10px] font-bold text-slate-400 tracking-[0.2em] uppercase">Chargement des utilisateurs...</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="bg-slate-50 text-slate-400 text-[10px] font-bold uppercase tracking-[0.1em]">
                                    <th className="px-10 py-6 pl-12">Identité</th>
                                    <th className="px-10 py-6">Privilèges</th>
                                    <th className="px-10 py-6">Créé le</th>
                                    <th className="px-10 py-6">Sécurité</th>
                                    <th className="px-10 py-6 text-right pr-12">Gestion</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                <AnimatePresence mode="popLayout">
                                    {users?.map((user: any) => {
                                        const roleIcon = getRoleIcon(user.role)
                                        return (
                                            <motion.tr
                                                key={user.id}
                                                layout
                                                initial={{ opacity: 0 }}
                                                animate={{ opacity: 1 }}
                                                exit={{ opacity: 0 }}
                                                className="group hover:bg-slate-50 transition-all"
                                            >
                                                <td className="px-10 py-6 pl-12">
                                                    <div className="flex items-center gap-4">
                                                        <div className="relative">
                                                            <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-slate-600 text-lg shadow-sm">
                                                                {user.firstName[0]}{user.lastName[0]}
                                                            </div>
                                                            {user.isVerified && (
                                                                <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-brand-green text-white rounded-full flex items-center justify-center shadow-md border-2 border-white">
                                                                    <span className="material-symbols-outlined text-[10px] font-bold">check</span>
                                                                </div>
                                                            )}
                                                        </div>
                                                        <div>
                                                            <div className="font-bold text-slate-900 text-base">{user.fullName}</div>
                                                            <div className="text-[11px] text-slate-500 font-medium flex items-center mt-0.5">
                                                                <span className="material-symbols-outlined text-[13px] mr-1 text-slate-400">mail</span>
                                                                {user.email}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-10 py-6">
                                                    <div className={`inline-flex items-center px-3 py-1.5 rounded-lg border text-[10px] font-bold uppercase tracking-widest transition-all ${getRoleBadgeStyles(user.role)}`}>
                                                        <span className="material-symbols-outlined text-[14px] mr-1.5">{roleIcon}</span>
                                                        {user.role}
                                                    </div>
                                                </td>
                                                <td className="px-10 py-6">
                                                    <div className="flex items-center gap-2 text-slate-500 text-xs font-bold">
                                                        <span className="material-symbols-outlined text-[16px] text-slate-300">schedule</span>
                                                        {user.createdAt ? format(new Date(user.createdAt), 'dd.MM.yyyy', { locale: fr }) : '--.--.----'}
                                                    </div>
                                                </td>
                                                <td className="px-10 py-6">
                                                    <div className="flex flex-col gap-1">
                                                        <div className={`flex items-center gap-2 text-[10px] font-bold uppercase tracking-wide ${user.isVerified ? 'text-brand-green' : 'text-slate-400'}`}>
                                                            <span className={`w-1.5 h-1.5 rounded-full ${user.isVerified ? 'bg-brand-green' : 'bg-slate-300'}`}></span>
                                                            {user.isVerified ? 'Vérifié' : 'Non Vérifié'}
                                                        </div>
                                                        <div className="flex items-center gap-1.5 text-[10px] text-slate-500 font-medium">
                                                            <span className="material-symbols-outlined text-[12px]">smartphone</span>
                                                            {user.phone || 'Aucun numéro'}
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-10 py-6 pr-12 text-right">
                                                    <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-all duration-300">
                                                        {!user.isVerified && (
                                                            <button
                                                                onClick={() => verifyUserMutation.mutate(user.id)}
                                                                className="w-10 h-10 flex items-center justify-center bg-brand-green text-white rounded-xl hover:bg-brand-dark transition-all shadow-md hover:shadow-lg active:scale-95"
                                                                title="Vérifier l'utilisateur"
                                                            >
                                                                <span className="material-symbols-outlined text-xl">how_to_reg</span>
                                                            </button>
                                                        )}

                                                        <div className="relative">
                                                            <select
                                                                onChange={(e) => updateRoleMutation.mutate({ id: user.id, role: e.target.value })}
                                                                className="appearance-none h-10 px-4 bg-white border border-slate-200 rounded-xl text-[10px] font-bold uppercase tracking-widest text-slate-600 outline-none hover:border-brand-green transition-all pr-8 cursor-pointer shadow-sm"
                                                                value={user.role}
                                                            >
                                                                <option value="passenger">Passager</option>
                                                                <option value="driver">Conducteur</option>
                                                                <option value="admin">Admin</option>
                                                            </select>
                                                            <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none text-sm">arrow_drop_down</span>
                                                        </div>

                                                        <button
                                                            onClick={() => toggleActiveMutation.mutate(user.id)}
                                                            className={`w-10 h-10 flex items-center justify-center rounded-xl border transition-all ${
                                                                user.isActive !== false
                                                                    ? 'bg-red-50 text-red-500 border-red-100 hover:bg-red-100'
                                                                    : 'bg-green-50 text-green-600 border-green-100 hover:bg-green-100'
                                                            }`}
                                                            title={user.isActive !== false ? 'Suspendre' : 'Réactiver'}
                                                        >
                                                            <span className="material-symbols-outlined text-xl">{user.isActive !== false ? 'block' : 'check_circle'}</span>
                                                        </button>
                                                    </div>
                                                </td>
                                            </motion.tr>
                                        )
                                    })}
                                </AnimatePresence>
                            </tbody>
                        </table>

                        {!isLoading && users?.length === 0 && (
                            <div className="py-32 text-center flex flex-col items-center">
                                <div className="w-20 h-20 bg-slate-50 rounded-[2rem] flex items-center justify-center mb-6 border border-slate-100">
                                    <span className="material-symbols-outlined text-4xl text-slate-300">person_off</span>
                                </div>
                                <h3 className="text-lg font-bold text-slate-900 tracking-tight">Aucun utilisateur trouvé</h3>
                                <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-2">Essayez d'ajuster vos filtres de recherche</p>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    )
}

export default UsersManagement
