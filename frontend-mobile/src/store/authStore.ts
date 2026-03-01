import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as SecureStore from 'expo-secure-store'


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
  verificationStatus?: 'pending' | 'approved' | 'rejected'
  vehicleId?: string
}

interface AuthState {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  accessToken: string | null
  refreshToken: string | null
  hasSeenOnboarding: boolean

  // Actions
  setUser: (user: User | null) => void
  setTokens: (accessToken: string, refreshToken: string) => void
  login: (user: User, accessToken: string, refreshToken: string) => void
  logout: () => void
  updateUser: (updates: Partial<User>) => void
  setLoading: (loading: boolean) => void
  setHasSeenOnboarding: (value: boolean) => void
  initializeAuth: () => Promise<void>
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

      initializeAuth: async () => {
        try {
          // Check stored auth state
          const state = get()

          // Load tokens from SecureStore
          const secureAccessToken = await SecureStore.getItemAsync('accessToken')
          const secureRefreshToken = await SecureStore.getItemAsync('refreshToken')

          if (secureAccessToken && secureRefreshToken) {
            set({
              accessToken: secureAccessToken,
              refreshToken: secureRefreshToken,
              isAuthenticated: !!state.user, // Only authenticated if user data is also present
              isLoading: false
            })
          } else {
            set({ isLoading: false, isAuthenticated: false })
          }
        } catch (error) {
          console.error("Failed to initialize auth:", error)
          set({ isLoading: false, isAuthenticated: false })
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
