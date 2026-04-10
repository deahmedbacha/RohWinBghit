import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as SecureStore from 'expo-secure-store'
import http from '../services/http'


export interface WalletSummary {
  balance: number
  currency: string
}

export interface User {
  id: string
  email: string
  firstName: string
  lastName: string
  fullName: string
  phone: string
  avatarUrl?: string
  role: 'passenger' | 'driver' | 'admin'
  isVerified: boolean
  identityStatus?: 'unverified' | 'pending' | 'verified' | 'rejected' | null
  identityRejectionReason?: string | null
  verificationStatus?: 'pending' | 'approved' | 'rejected'
  vehicleId?: string

  // Profile extensions
  bio?: string | null
  city?: string | null
  wilayaCode?: string | null
  language?: 'fr' | 'ar' | 'en'
  theme?: 'light' | 'dark' | 'system'
  notificationsEnabled?: boolean
  referralCode?: string | null
  referredBy?: string | null

  // Derived stats (from /users/me)
  ratingAvg?: number
  ratingCount?: number
  completedBookingsCount?: number
  completedRidesCount?: number
  membershipLevel?: 'nouveau' | 'privilege' | 'or' | 'platine'
  nextLevel?: 'privilege' | 'or' | 'platine' | null
  tripsToNext?: number | null
  membershipProgress?: number
  hasVerifiedIdentity?: boolean

  wallet?: WalletSummary
}

interface AuthState {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  accessToken: string | null
  refreshToken: string | null
  hasSeenOnboarding: boolean
  hasSkippedVerification: boolean

  // Actions
  setUser: (user: User | null) => void
  setTokens: (accessToken: string, refreshToken: string) => void
  login: (user: User, accessToken: string, refreshToken: string) => void
  logout: () => Promise<void>
  updateUser: (updates: Partial<User>) => void
  setLoading: (loading: boolean) => void
  setHasSeenOnboarding: (value: boolean) => void
  setHasSkippedVerification: () => void
  initializeAuth: () => Promise<void>
  checkAuth: () => Promise<void>
  refreshMe: () => Promise<User | null>
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      isLoading: true,
      accessToken: null,
      refreshToken: null,
      hasSeenOnboarding: false,
      hasSkippedVerification: false,

      setUser: (user) => set({ user, isAuthenticated: !!user }),

      setTokens: async (accessToken, refreshToken) => {
        await SecureStore.setItemAsync('accessToken', accessToken)
        await SecureStore.setItemAsync('refreshToken', refreshToken)
        set({ accessToken, refreshToken })
      },

      login: async (user, accessToken, refreshToken) => {
        await SecureStore.setItemAsync('accessToken', accessToken)
        await SecureStore.setItemAsync('refreshToken', refreshToken)
        set({
          user,
          isAuthenticated: true,
          accessToken,
          refreshToken,
          isLoading: false,
        })
      },

      logout: async () => {
        try {
          await http.post('/auth/logout')
        } catch {
          // Network / 401 / etc. — we still clear locally
        }
        await SecureStore.deleteItemAsync('accessToken')
        await SecureStore.deleteItemAsync('refreshToken')
        set({
          user: null,
          isAuthenticated: false,
          accessToken: null,
          refreshToken: null,
          isLoading: false,
        })
      },

      updateUser: (updates) => set((state) => ({
        user: state.user ? { ...state.user, ...updates } : null,
      })),

      setLoading: (isLoading) => set({ isLoading }),

      setHasSeenOnboarding: (value) => set({ hasSeenOnboarding: value }),

      setHasSkippedVerification: () => set({ hasSkippedVerification: true }),

      initializeAuth: async () => {
        try {
          const secureAccessToken = await SecureStore.getItemAsync('accessToken')
          const secureRefreshToken = await SecureStore.getItemAsync('refreshToken')
          const biometricEnabled = await SecureStore.getItemAsync('biometricEnabled')

          if (secureAccessToken && secureRefreshToken) {
            if (biometricEnabled === 'true') {
              set({
                accessToken: secureAccessToken,
                refreshToken: secureRefreshToken,
                isAuthenticated: false, // Force login screen
                isLoading: false
              })
            } else {
              set({
                accessToken: secureAccessToken,
                refreshToken: secureRefreshToken,
                isAuthenticated: true,
                isLoading: false
              })
            }
          } else {
            set({ isLoading: false, isAuthenticated: false })
          }
        } catch (error) {
          console.error("Failed to initialize auth:", error)
          set({ isLoading: false, isAuthenticated: false })
        }
      },

      checkAuth: async () => {
        const state = get()
        await state.initializeAuth()
      },

      refreshMe: async () => {
        try {
          const response = await http.get('/users/me')
          const fetched = response.data?.data?.user as User | undefined
          if (!fetched) return null
          set((state) => ({
            user: state.user ? { ...state.user, ...fetched } : fetched,
            isAuthenticated: true,
          }))
          return fetched
        } catch (error) {
          console.error('refreshMe error:', error)
          return null
        }
      },

    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: (state) => {
        return (rehydratedState) => {
          if (rehydratedState) {
            rehydratedState.setLoading(false)
          }
        }
      },
      partialize: (state) => ({
        user: state.user,
        hasSeenOnboarding: state.hasSeenOnboarding,
        // DONT persist 'accessToken' and 'refreshToken' in AsyncStorage, they are in SecureStore
      }),

    }
  )
)
