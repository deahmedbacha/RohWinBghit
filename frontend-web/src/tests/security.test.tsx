/** Regression tests — sessions, route guard, URLs. */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios'
import axios, { AxiosError } from 'axios'
import api from '../services/api'
import { API_ORIGIN, isSameSite } from '../services/config'
import { queryClient } from '../services/queryClient'
import { logoutUser } from '../services/session'
import { useAuthStore } from '../store/authStore'
import ProtectedRoute from '../components/common/ProtectedRoute'
import { avatarSrc, initialsAvatar, resolveMediaUrl } from '../utils/media'
import { isChargilyUrl, safeReturnPath } from '../utils/safeUrl'

const user = { id: 'u1', firstName: 'Amine', role: 'passenger' } as never
const store = () => useAuthStore.getState()

/** Fake server: `handler` gives [status, body]. */
const serve = (handler: (config: InternalAxiosRequestConfig) => [number, unknown]) => {
  const adapter: AxiosAdapter = async (config) => {
    await new Promise((resolve) => setTimeout(resolve, 5))
    const [status, data] = handler(config)
    const response = { status, data, config, headers: {}, statusText: '' }
    if (status >= 400) throw new AxiosError('refused', undefined, config, null, response)
    return response
  }
  api.defaults.adapter = adapter
  axios.defaults.adapter = adapter
}

beforeEach(() => {
  store().reset()
  sessionStorage.clear()
})

describe('Session', () => {
  it('stores neither the access token nor the user', () => {
    store().login(user, 'access-1', 'refresh-1')
    const stored = JSON.stringify({ ...sessionStorage })
    expect(stored).not.toContain('access-1')
    expect(stored).not.toContain('Amine')
    expect(stored).not.toContain('refresh-1') // same site as the API here: HttpOnly cookie
    expect(stored).toContain('hasSession')
  })

  it('simultaneous 401s share one refresh and are all replayed', async () => {
    store().login(user, 'old', 'r1')
    let refreshes = 0
    serve((config) => {
      if (config.url?.endsWith('/auth/refresh')) {
        refreshes += 1
        return [200, { data: { accessToken: 'new', refreshToken: 'r2' } }]
      }
      return config.headers.Authorization === 'Bearer new' ? [200, { url: config.url }] : [401, {}]
    })
    const results = await Promise.all(['/a', '/b', '/c'].map((url) => api.get(url)))
    expect(results.map((r) => r.data.url)).toEqual(['/a', '/b', '/c'])
    expect(refreshes).toBe(1)
  })

  it('a refused refresh ends the session, an unreachable server does not', async () => {
    const refreshAnswers = (status: number) => serve((c) => (c.url?.endsWith('/auth/refresh') ? [status, {}] : [401, {}]))
    vi.spyOn(console, 'error').mockImplementation(() => {}) // jsdom: navigation not implemented

    store().login(user, 'old', 'r1')
    refreshAnswers(503)
    await expect(api.get('/a')).rejects.toThrow()
    expect(store().isAuthenticated).toBe(true)

    refreshAnswers(401)
    await expect(api.get('/a')).rejects.toThrow()
    expect(store().isAuthenticated).toBe(false)
  })

  it('logout empties the cache and tells the server, even when it fails', async () => {
    store().login(user, 'access-1', 'r1')
    queryClient.setQueryData(['my-bookings'], ['private'])
    const calls: InternalAxiosRequestConfig[] = []
    serve((config) => { calls.push(config); return [500, {}] })
    await logoutUser()
    expect(store()).toMatchObject({ user: null, accessToken: null, isAuthenticated: false, hasSession: false })
    expect(queryClient.getQueryData(['my-bookings'])).toBeUndefined()
    expect(calls).toHaveLength(1)
    expect(calls[0].url).toContain('/auth/logout')
    expect(calls[0].headers.Authorization).toBe('Bearer access-1')
    expect(calls[0].withCredentials).toBe(true)
  })
})

describe('ProtectedRoute', () => {
  const open = () => render(
    <MemoryRouter initialEntries={['/admin']}>
      <Routes>
        <Route path="/" element={<p>home</p>} />
        <Route path="/login" element={<p>login</p>} />
        <Route element={<ProtectedRoute allowedRoles={['admin']} />}><Route path="/admin" element={<p>secret</p>} /></Route>
      </Routes>
    </MemoryRouter>,
  )

  it.each([
    [{ isAuthenticated: true, user: null }, 'login'], // forged storage: no user
    [{ isAuthenticated: false, user: { role: 'admin' } }, 'login'],
    [{ isAuthenticated: true, user: { role: 'driver' } }, 'home'],
    [{ isAuthenticated: true, user: { role: 'admin' } }, 'secret'],
  ])('%o → %s', (state, expected) => {
    useAuthStore.setState(state as never)
    open()
    expect(screen.getByText(expected)).toBeInTheDocument()
  })
})

describe('URLs', () => {
  it('media: only our own server', () => {
    expect(resolveMediaUrl('/uploads/avatars/a.jpg')).toBe(`${API_ORIGIN}/uploads/avatars/a.jpg`)
    expect(resolveMediaUrl(`${API_ORIGIN}/api/chats/media/x`)).toBe(`${API_ORIGIN}/api/chats/media/x`)
    for (const url of ['https://evil.example/p.gif', '//evil.example/p.gif', 'javascript:alert(1)', 'data:text/html,x', 'null', '', null]) {
      expect(resolveMediaUrl(url)).toBeUndefined()
    }
    expect(avatarSrc('https://evil.example/p.gif', 'Amine B')).toMatch(/^data:image\/svg/)
    expect(decodeURIComponent(initialsAvatar('<script> &x'))).toContain('>&#60;&#38;</text>')
  })

  it('checkout: only Chargily, over https', () => {
    for (const url of ['https://pay.chargily.net/test/checkouts/1', 'https://pay.chargily.com/x', 'https://checkout.chargily.dz/x']) {
      expect(isChargilyUrl(url)).toBe(true)
    }
    for (const url of [
      'http://pay.chargily.net/x', 'https://pay.chargily.net.evil.com/', 'https://evilchargily.com/', 'https://chargily.com.evil.dz/',
      'https://pay.chargily.net@evil.com/', 'javascript:alert(1)//pay.chargily.net', undefined,
    ]) expect(isChargilyUrl(url)).toBe(false)
  })

  it('return path: only inside the site', () => {
    expect(safeReturnPath('/passenger/bookings?x=1', '/p')).toBe('/passenger/bookings?x=1')
    for (const from of ['//evil.com', '/\\evil.com', 'https://evil.com', '/\t/evil.com', undefined, 5]) expect(safeReturnPath(from, '/p')).toBe('/p')
  })

  it('cookie mode: only when page and API are on the same site', () => {
    expect(isSameSite('app.rohwin.dz', 'api.rohwin.dz')).toBe(true)
    expect(isSameSite('rohwin.vercel.app', 'x.up.railway.app')).toBe(false)
    expect(isSameSite('a.vercel.app', 'b.vercel.app')).toBe(false)
  })
})
