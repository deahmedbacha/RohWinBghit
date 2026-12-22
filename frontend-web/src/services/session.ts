import axios from 'axios'
import api, { refreshSession, isSessionRejected } from './api'
import { API_BASE_URL } from './config'
import { queryClient } from './queryClient'
import { useAuthStore } from '../store/authStore'

/** Forget everything about the current user in this tab. */
export function clearSession() {
  useAuthStore.getState().reset()
  queryClient.clear()
}

/**
 * Log out: the server revokes both tokens and clears the refresh cookie. The
 * tab is cleaned first, so it works offline too.
 */
export async function logoutUser(): Promise<void> {
  const { accessToken, refreshToken } = useAuthStore.getState()
  clearSession()
  try {
    await axios.post(
      `${API_BASE_URL}/auth/logout`,
      refreshToken ? { refreshToken } : {},
      {
        withCredentials: true,
        timeout: 10000,
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
      },
    )
  } catch (error) {
    console.warn('Logout: the server could not be reached', error)
  }
}

let restoring: Promise<void> | null = null

/**
 * Page load: get a new access token, then the user as the server knows it now
 * (role changed, account suspended…). Runs once per page.
 */
export function restoreSession(): Promise<void> {
  restoring ??= (async () => {
    const store = useAuthStore.getState()
    if (!store.hasSession) return store.setLoading(false)
    try {
      await refreshSession()
      const { data } = await api.get('/users/me')
      useAuthStore.getState().setUser(data.data.user)
    } catch (error) {
      if (isSessionRejected(error)) clearSession()
    } finally {
      useAuthStore.getState().setLoading(false)
    }
  })()
  return restoring
}
