import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as SecureStore from 'expo-secure-store'
import * as LocalAuthentication from 'expo-local-authentication'
import http from '../services/http'
import { queryClient } from '../services/queryClient'
import type { User, WalletSummary } from '../types'
import { NotificationsService } from '../services/notifications.service'

export type { User, WalletSummary }

interface AuthState {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  accessToken: string | null
  refreshToken: string | null
  /** A session exists on this device but waits for the biometric check. */
  biometricLocked: boolean
  hasSeenOnboarding: boolean
  hasSkippedVerification: boolean

  // Actions
  setUser: (user: User | null) => void
  setTokens: (accessToken: string, refreshToken: string) => Promise<void>
  login: (user: User, accessToken: string, refreshToken: string) => Promise<void>
  logout: () => Promise<void>
  updateUser: (updates: Partial<User>) => void
  setLoading: (loading: boolean) => void
  setHasSeenOnboarding: (value: boolean) => void
  setHasSkippedVerification: () => void
  initializeAuth: () => Promise<void>
  unlockWithBiometrics: () => Promise<boolean>
  checkAuth: () => Promise<void>
  refreshMe: () => Promise<User | null>
}

// ── Encrypted storage ────────────────────────────────────────────────────────

const SECURE_OPTIONS = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }
const SESSION_KEYS = ['accessToken', 'refreshToken', 'sessionProfile']

// Writes run one after the other, in the order the in-memory state changed:
// a refresh finishing during a logout can't leave its tokens behind.
let secureQueue: Promise<unknown> = Promise.resolve()
function enqueue(task: () => Promise<void>): Promise<void> {
  const run = secureQueue.then(task)
  secureQueue = run.catch(() => {})
  return run
}

async function writeSecure(key: string, value: string) {
  // iOS keeps the accessibility class of an existing entry on update, so
  // entries written by older versions have to be deleted first
  await SecureStore.deleteItemAsync(key)
  await SecureStore.setItemAsync(key, value, SECURE_OPTIONS)
}

const saveTokens = (accessToken: string, refreshToken: string) =>
  enqueue(async () => {
    await writeSecure('accessToken', accessToken)
    await writeSecure('refreshToken', refreshToken)
  })

/** Just enough to open the right home screen when the app starts offline. */
const saveProfile = (user: User) =>
  enqueue(() =>
    writeSecure('sessionProfile', JSON.stringify({ id: user.id, role: user.role, firstName: user.firstName }))
  ).catch(() => {})

const clearSecureSession = () =>
  enqueue(async () => {
    for (const key of SESSION_KEYS) await SecureStore.deleteItemAsync(key)
  })

async function readProfile(): Promise<User | null> {
  try {
    const raw = await SecureStore.getItemAsync('sessionProfile')
    return raw ? (JSON.parse(raw) as User) : null
  } catch {
    return null
  }
}

/** The server no longer accepts this account or session (≠ network problem). */
const isSessionRejected = (error: any) => [401, 403, 404].includes(error?.response?.status)

/** Nothing of one account may be visible to the next one on this phone. */
function clearAccountData() {
  // Loaded lazily: these modules import this store
  require('../hooks/useSocket').disconnectSocket()
  queryClient.clear()

  const ride = require('./rideStore').useRideStore.getState()
  ride.resetPassengerRide()
  ride.resetDriverSession()
  require('./userStore').useUserStore.getState().reset()
  require('./notificationsStore').useNotificationsStore.getState().reset()
}

const SIGNED_OUT = {
  user: null,
  isAuthenticated: false,
  accessToken: null,
  refreshToken: null,
  biometricLocked: false,
  isLoading: false,
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => {
      /** Put the stored tokens in memory, then check them against the server. */
      const openSession = async (accessToken: string, refreshToken: string) => {
        set({ accessToken, refreshToken })
        try {
          const response = await http.get('/users/me', { timeout: 8000 })
          const user = response.data?.data?.user as User | undefined
          if (!user) throw new Error('Profil indisponible')
          set({ user, isAuthenticated: true, biometricLocked: false, isLoading: false })
          await saveProfile(user)
        } catch (error) {
          if (!get().refreshToken) return // the failed refresh already logged out
          if (isSessionRejected(error)) {
            await get().logout()
            return
          }
          // Offline: keep the session, the profile is completed once connected
          const profile = await readProfile()
          if (profile) {
            set({ user: profile, isAuthenticated: true, biometricLocked: false, isLoading: false })
          } else {
            set(SIGNED_OUT)
          }
        }
      }

      return {
        user: null,
        isAuthenticated: false,
        isLoading: true,
        accessToken: null,
        refreshToken: null,
        biometricLocked: false,
        hasSeenOnboarding: false,
        hasSkippedVerification: false,

        setUser: (user) => set({ user, isAuthenticated: !!user }),

        setTokens: async (accessToken, refreshToken) => {
          set({ accessToken, refreshToken })
          await saveTokens(accessToken, refreshToken)
        },

        login: async (user, accessToken, refreshToken) => {
          set({
            user,
            isAuthenticated: true,
            accessToken,
            refreshToken,
            biometricLocked: false,
            isLoading: false,
          })
          await saveTokens(accessToken, refreshToken)
          await saveProfile(user)

          // Register push token asynchronously — must not block the login flow
          NotificationsService.registerForPushNotifications().catch((err) =>
            console.warn('[AuthStore] Push token registration failed:', err?.message)
          )
        },

        logout: async () => {
          // Keep the tokens: the server needs them to end the session
          const { accessToken, refreshToken } = get()

          set({ ...SIGNED_OUT, hasSkippedVerification: false })
          clearAccountData()

          try {
            await clearSecureSession()
          } catch (e: any) {
            console.error('Failed to clear SecureStore on logout:', e?.message)
          }

          await NotificationsService.clearBadge().catch(() => {})

          if (!accessToken && !refreshToken) return
          const request = {
            headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
            timeout: 8000,
          }
          // Offline or already expired: the phone is logged out either way
          await http.delete('/notifications/token', request).catch(() => {})
          await http.post('/auth/logout', refreshToken ? { refreshToken } : {}, request).catch(() => {})
        },

        updateUser: (updates) => {
          set((state) => ({
            user: state.user ? { ...state.user, ...updates } : null,
          }))
          const { user } = get()
          if (user && (updates.role || updates.firstName)) saveProfile(user)
        },

        setLoading: (isLoading) => set({ isLoading }),

        setHasSeenOnboarding: (value) => set({ hasSeenOnboarding: value }),

        setHasSkippedVerification: () => set({ hasSkippedVerification: true }),

        initializeAuth: async () => {
          try {
            const accessToken = await SecureStore.getItemAsync('accessToken')
            const refreshToken = await SecureStore.getItemAsync('refreshToken')
            const biometricEnabled = await SecureStore.getItemAsync('biometricEnabled')

            if (!accessToken || !refreshToken) {
              set({ isLoading: false, isAuthenticated: false })
              return
            }
            if (biometricEnabled === 'true') {
              // The tokens stay in the keychain until unlockWithBiometrics()
              set({ ...SIGNED_OUT, biometricLocked: true })
              return
            }
            await openSession(accessToken, refreshToken)
          } catch (error: any) {
            console.error('Failed to initialize auth:', error?.message)
            set({ isLoading: false, isAuthenticated: false })
          }
        },

        unlockWithBiometrics: async () => {
          if (!get().biometricLocked) return false

          const result = await LocalAuthentication.authenticateAsync({
            promptMessage: 'Authentification requise',
            fallbackLabel: 'Utiliser le mot de passe',
            cancelLabel: 'Annuler',
          })
          if (!result.success) return false

          const accessToken = await SecureStore.getItemAsync('accessToken')
          const refreshToken = await SecureStore.getItemAsync('refreshToken')
          // Somebody may have logged in normally while the prompt was open
          if (!get().biometricLocked || !accessToken || !refreshToken) return false

          await openSession(accessToken, refreshToken)
          return get().isAuthenticated
        },

        checkAuth: async () => {
          await get().initializeAuth()
        },

        refreshMe: async () => {
          const session = get().refreshToken
          try {
            const response = await http.get('/users/me')
            const fetched = response.data?.data?.user as User | undefined
            // Ignore an answer that arrives after a logout
            if (!fetched || !session || !get().refreshToken) return null
            set((state) => ({
              user: state.user ? { ...state.user, ...fetched } : fetched,
              isAuthenticated: true,
            }))
            await saveProfile(fetched)
            return fetched
          } catch (error: any) {
            console.warn('refreshMe error:', error?.message)
            if (isSessionRejected(error) && get().refreshToken) await get().logout()
            return null
          }
        },
      }
    },
    {
      name: 'auth-storage',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      // AsyncStorage is not encrypted: no profile, no token
      partialize: (state) => ({ hasSeenOnboarding: state.hasSeenOnboarding }),
      // Version 0 also stored the whole profile — drop it from the phone
      migrate: (persisted: any) => ({ hasSeenOnboarding: !!persisted?.hasSeenOnboarding }) as any,
    }
  )
)
