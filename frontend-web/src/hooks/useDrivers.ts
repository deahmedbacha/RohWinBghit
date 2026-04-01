import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminApi } from '../services/api'
import toast from 'react-hot-toast'

export type DriverStatus = 'all' | 'verified' | 'pending' | 'suspended'

interface UseDriversOptions {
  status?: DriverStatus
  search?: string
}

export function useDrivers({ status, search }: UseDriversOptions = {}) {
  const params: Record<string, string> = {}
  if (status && status !== 'all') params.status = status
  if (search) params.search = search

  return useQuery({
    queryKey: ['admin-drivers', status, search],
    queryFn: async () => {
      const r = await adminApi.getDrivers(params)
      return r.data.data as { drivers: any[]; counts: Record<string, number> }
    },
    staleTime: 30_000,
  })
}

export function useDriverDetail(id: string | null) {
  return useQuery({
    queryKey: ['admin-driver-detail', id],
    queryFn: async () => {
      const r = await adminApi.getDriverDetail(id!)
      return r.data.data
    },
    enabled: !!id,
    staleTime: 10_000,
  })
}

export function useDriverMutations() {
  const qc = useQueryClient()
  const invalidate = () => qc.invalidateQueries({ queryKey: ['admin-drivers'] })

  const verifyMutation = useMutation({
    mutationFn: (id: string) => adminApi.verifyDriver(id),
    onSuccess: () => { invalidate(); toast.success('✅ Conducteur vérifié !') },
    onError: () => toast.error('Échec de la vérification'),
  })

  const suspendMutation = useMutation({
    mutationFn: (id: string) => adminApi.suspendDriver(id),
    onSuccess: (res) => {
      invalidate()
      const msg = res.data?.message || 'Statut mis à jour'
      toast.success(msg)
    },
    onError: () => toast.error('Échec de la mise à jour'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminApi.deleteDriver(id),
    onSuccess: () => { invalidate(); toast.success('🗑 Conducteur supprimé') },
    onError: () => toast.error('Échec de la suppression'),
  })

  return { verifyMutation, suspendMutation, deleteMutation }
}
