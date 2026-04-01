import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminApi } from '../../services/api'
import toast from 'react-hot-toast'
import type { AdminUser, UserFilters, UsersResponse } from '../../types/admin/user.types'

const QUERY_KEY = 'admin-users'

export function useUsers(filters: Partial<UserFilters> = {}) {
  const params: Record<string, string | number> = {}
  if (filters.search) params.search = filters.search
  if (filters.role && filters.role !== 'all') params.role = filters.role
  if (filters.status && filters.status !== 'all') params.status = filters.status
  if (filters.sort) params.sort = filters.sort
  if (filters.page) params.page = filters.page
  if (filters.limit) params.limit = filters.limit

  return useQuery({
    queryKey: [QUERY_KEY, filters],
    queryFn: async () => {
      const r = await adminApi.getUsers(params as any)
      return r.data.data as UsersResponse
    },
    staleTime: 30_000,
    placeholderData: (prev) => prev,
  })
}

export function useUser(id: string | null) {
  return useQuery({
    queryKey: [QUERY_KEY, 'detail', id],
    queryFn: async () => {
      const r = await adminApi.getUserDetail(id!)
      return r.data.data as AdminUser
    },
    enabled: !!id,
    staleTime: 15_000,
  })
}

export function useUpdateUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<AdminUser> }) =>
      adminApi.updateUser(id, data as any),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] })
      qc.invalidateQueries({ queryKey: [QUERY_KEY, 'detail', id] })
      toast.success('Utilisateur mis à jour ✓')
    },
    onError: () => toast.error('Erreur lors de la mise à jour'),
  })
}

export function useSuspendUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => adminApi.toggleUserActive(id),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] })
      toast.success(res.data?.message || 'Statut mis à jour')
    },
    onError: () => toast.error('Échec de la mise à jour du statut'),
  })
}

export function useDeleteUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => adminApi.deleteUser(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] })
      toast.success('🗑 Utilisateur supprimé')
    },
    onError: () => toast.error('Impossible de supprimer cet utilisateur'),
  })
}

export function useChangeUserRole() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, role }: { id: string; role: string }) =>
      adminApi.updateUserRole(id, role),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] })
      toast.success('Rôle mis à jour ✓')
    },
    onError: () => toast.error('Erreur lors du changement de rôle'),
  })
}

export function useVerifyUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => adminApi.verifyUser(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] })
      toast.success('✅ Utilisateur vérifié')
    },
    onError: () => toast.error('Échec de la vérification'),
  })
}

export function useExportUsers(filters: Partial<UserFilters>) {
  return async () => {
    try {
      const params: Record<string, string> = {}
      if (filters.search) params.search = filters.search
      if (filters.role && filters.role !== 'all') params.role = filters.role
      if (filters.status && filters.status !== 'all') params.status = filters.status
      const r = await adminApi.exportUsers(params)
      const url = URL.createObjectURL(new Blob([r.data], { type: 'text/csv' }))
      const a = document.createElement('a')
      a.href = url
      a.download = 'utilisateurs.csv'
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Export CSV téléchargé ✓')
    } catch {
      toast.error('Erreur lors de l\'export')
    }
  }
}
