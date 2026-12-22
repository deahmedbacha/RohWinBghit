/** Where the API lives. Never localhost in a production build. */
export const API_BASE_URL: string = (
  import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:8080/api' : '/api')
).replace(/\/+$/, '')

/** Origin of the API; the page's own origin when VITE_API_URL is relative ("/api"). */
export const API_ORIGIN = new URL(API_BASE_URL, window.location.origin).origin

// Domains shared by unrelated customers: two names under them are two sites
const SHARED_HOSTING = ['vercel.app', 'railway.app', 'netlify.app', 'onrender.com']

export function isSameSite(a: string, b: string): boolean {
  if (a === b) return true
  const site = (host: string) => host.split('.').slice(-2).join('.')
  return a.includes('.') && site(a) === site(b) && !SHARED_HOSTING.includes(site(a))
}

/**
 * The refresh token lives in an HttpOnly, SameSite=Strict cookie. Browsers only
 * send it when page and API are on the same site (app.x.dz + api.x.dz, or an
 * "/api" proxy). Elsewhere the token has to stay in sessionStorage.
 */
export const USES_REFRESH_COOKIE = isSameSite(window.location.hostname, new URL(API_ORIGIN).hostname)
