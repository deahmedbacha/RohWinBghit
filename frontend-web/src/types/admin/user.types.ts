export type UserRole = 'passenger' | 'driver' | 'admin'
export type UserStatusFilter = 'all' | 'verified' | 'pending' | 'suspended'
export type SortOption = 'created_at_desc' | 'created_at_asc' | 'name_asc' | 'name_desc'
export type ViewMode = 'table' | 'card'

export interface AdminUser {
  id: string
  firstName: string
  lastName: string
  fullName: string
  email: string
  phone?: string
  role: UserRole
  isVerified: boolean
  isActive: boolean
  createdAt: string
  avatarUrl?: string
  verificationStatus?: string
  emailVerifiedAt?: string
  lastLoginAt?: string
  status?: string
  ratingAvg?: number
  ratingCount?: number
  walletBalance?: number
  gender?: string
  tripCount?: number
  bookingCount?: number
  recentTrips?: RecentTrip[]
}

export interface RecentTrip {
  id: string
  status: string
  departure_time: string
  price_per_seat: number
  from_city: string
  to_city: string
}

export interface UserStats {
  total: number
  active: number
  pending: number
  suspended: number
  newThisMonth: number
  newLastMonth: number
}

export interface UsersResponse {
  users: AdminUser[]
  total: number
  page: number
  totalPages: number
  stats: UserStats
}

export interface UserFilters {
  search: string
  role: UserRole | 'all'
  status: UserStatusFilter
  sort: SortOption
  page: number
  limit: number
}
