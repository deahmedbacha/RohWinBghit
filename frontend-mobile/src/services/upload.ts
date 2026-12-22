import { API_URL } from '../constants/config'
import { useAuthStore } from '../store/authStore'
import { refreshAccessToken } from './http'

/**
 * Authenticated multipart POST.
 *
 * Axios mishandles React Native's FormData boundary on some devices, so uploads
 * go through fetch — with the same "refresh once on 401" behaviour as `http`.
 * Never set Content-Type here: fetch has to generate the boundary itself.
 *
 * Failures carry `response: { status, data }`, like axios errors.
 */
export async function uploadMultipart<T = any>(
    path: string,
    body: FormData,
    options: { signal?: AbortSignal } = {},
): Promise<{ data: T }> {
    const send = (token: string | null) =>
        fetch(`${API_URL}${path}`, {
            method: 'POST',
            body,
            headers: token ? { Authorization: `Bearer ${token}` } : {},
            signal: options.signal,
        })

    let response = await send(useAuthStore.getState().accessToken)
    if (response.status === 401) {
        response = await send(await refreshAccessToken())
    }

    const data = await response.json().catch(() => null)
    if (!response.ok) {
        throw Object.assign(new Error(data?.message || `Erreur serveur (${response.status})`), {
            response: { status: response.status, data },
        })
    }
    return { data }
}
