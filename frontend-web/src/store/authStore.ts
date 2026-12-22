import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { USES_REFRESH_COOKIE } from '../services/config'
import type { User } from '../types'

export interface AuthState {
  user: User | null
  isAuthenticated: boolean
  /** true until the session of a previous page load has been checked */
  isLoading: boolean
  accessToken: string | null
  /** Only kept when the HttpOnly refresh cookie cannot reach the API */
  refreshToken: string | null
  /** A session was opened in this tab: worth trying to restore it on reload */
  hasSession: boolean

  // Actions
  setUser: (user: User | null) => void
  setTokens: (accessToken: string, refreshToken?: string | null) => void
  login: (user: User, accessToken: string, refreshToken?: string | null) => void
  /** Local state only — use logoutUser() from services/session to log out */
  reset: () => void
  updateUser: (updates: Partial<User>) => void
  setLoading: (loading: boolean) => void
}

const keep = (refreshToken?: string | null) => (USES_REFRESH_COOKIE ? null : refreshToken ?? null)

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      isLoading: true,
      accessToken: null,
      refreshToken: null,
      hasSession: false,

      setUser: (user) => set({ user, isAuthenticated: !!user }),

      setTokens: (accessToken, refreshToken) =>
        set({ accessToken, refreshToken: keep(refreshToken), hasSession: true }),

      login: (user, accessToken, refreshToken) => set({
        user,
        isAuthenticated: true,
        isLoading: false,
        accessToken,
        refreshToken: keep(refreshToken),
        hasSession: true,
      }),

      reset: () => set({
        user: null,
        isAuthenticated: false,
        isLoading: false,
        accessToken: null,
        refreshToken: null,
        hasSession: false,
      }),

      updateUser: (updates) => set((state) => ({
        user: state.user ? { ...state.user, ...updates } : null,
      })),

      setLoading: (isLoading) => set({ isLoading }),
    }),
    {
      name: 'auth-storage',
      version: 2, // drops what older versions stored (user, access token)
      migrate: (_old, _version) => ({ hasSession: false, refreshToken: null }) as unknown as AuthState,
      storage: createJSONStorage(() => sessionStorage),
      // No access token and no personal data on disk
      partialize: (state) => ({
        hasSession: state.hasSession,
        refreshToken: state.refreshToken,
      }) as AuthState,
    }
  )
)
