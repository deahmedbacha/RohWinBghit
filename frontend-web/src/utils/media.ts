import { API_ORIGIN } from '../services/config'

/**
 * URL of a file served by our own API (avatars, vehicle photos, chat media).
 * Anything hosted elsewhere is refused: a third-party URL stored in a profile
 * or a message would reveal the IP address of everyone who sees it.
 */
export const resolveMediaUrl = (url?: string | null): string | undefined => {
  if (!url || url === 'null' || url === 'undefined') return undefined
  if (/^blob:/i.test(url)) return url // created by this page
  try {
    const resolved = new URL(url, API_ORIGIN)
    const ours = resolved.origin === API_ORIGIN || resolved.origin === window.location.origin
    return ours && /^https?:$/.test(resolved.protocol) ? resolved.href : undefined
  } catch {
    return undefined
  }
}

const escapeXml = (text: string) => text.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`)

/** Avatar with the initials of a name, drawn locally as an SVG data URL. */
export const initialsAvatar = (name?: string | null, background = '#16a34a'): string => {
  const words = (name ?? '').trim().split(/\s+/).filter((w) => w && w !== 'undefined' && w !== 'null')
  const initials = words.slice(0, 2).map((w) => [...w][0]).join('').toUpperCase() || '?'
  return `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="${escapeXml(background)}"/>`
    + `<text x="40" y="41" dy=".35em" text-anchor="middle" fill="#fff" font-family="sans-serif" font-weight="700" font-size="32">${escapeXml(initials)}</text></svg>`,
  )}`
}

/** Photo of a person, or their initials. */
export const avatarSrc = (url?: string | null, name?: string | null): string =>
  resolveMediaUrl(url) ?? initialsAvatar(name)

/** onError handler: replace a photo that cannot be loaded by the initials. */
export const fallbackToInitials = (name?: string | null) => (e: { currentTarget: HTMLImageElement }) => {
  e.currentTarget.onerror = null
  e.currentTarget.src = initialsAvatar(name)
}
