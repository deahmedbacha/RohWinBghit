/** Chargily's own hosts — the only place we send somebody to pay. */
const CHARGILY_HOST = /^(?:pay\.chargily\.net|(?:[a-z0-9-]+\.)+chargily\.(?:com|dz))$/

export function isChargilyUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false
  try {
    const { protocol, hostname, username, password } = new URL(url)
    return protocol === 'https:' && !username && !password && CHARGILY_HOST.test(hostname)
  } catch {
    return false
  }
}

/** Leave for the hosted payment page; throws when the address is not Chargily's. */
export function redirectToCheckout(url: unknown): void {
  if (!isChargilyUrl(url)) throw new Error('URL de paiement invalide')
  window.location.href = url
}

/** Path to go back to after login: only a path of this site. */
export function safeReturnPath(from: unknown, fallback: string): string {
  const isLocal = typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') && !/[\\\s]/.test(from)
  return isLocal ? from : fallback
}
