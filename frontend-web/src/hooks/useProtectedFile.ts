import { useEffect, useState } from 'react'
import api from '../services/api'

const SAFE_TYPES = ['video/mp4', 'video/quicktime', 'video/webm', 'application/pdf', 'image/jpeg', 'image/png', 'image/webp']

export interface ProtectedFile {
  url: string
  isPdf: boolean
}

/**
 * Identity and vehicle papers are private: they are downloaded with the user's
 * token and shown through an object URL. Types a browser could execute (HTML,
 * SVG…) are refused.
 * @param path API path, e.g. "/users/me/documents/license-front"
 * @param version change it to download the file again
 */
export function useProtectedFile(path?: string | null, version = 0) {
  const [state, setState] = useState<{ file: ProtectedFile | null; failed: boolean }>({ file: null, failed: false })

  useEffect(() => {
    setState({ file: null, failed: false })
    if (!path) return
    let url = ''
    const controller = new AbortController()

    api.get<Blob>(path, { responseType: 'blob', signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return
        const type = data.type.split(';')[0].trim().toLowerCase()
        if (!SAFE_TYPES.includes(type)) throw new Error(`Unexpected file type: ${type}`)
        url = URL.createObjectURL(new Blob([data], { type }))
        setState({ file: { url, isPdf: type === 'application/pdf' }, failed: false })
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ file: null, failed: true })
      })

    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [path, version])

  return state
}
