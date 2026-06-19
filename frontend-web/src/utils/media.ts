/**
 * Media URL resolver
 * Converts backend-relative /uploads/... paths to absolute URLs
 * because the backend serves files on its own port (8080),
 * not on Vite's dev port (3000).
 */
const API_BASE = (import.meta.env.VITE_API_URL as string)?.replace('/api', '') || 'http://localhost:8080';

export const resolveMediaUrl = (url?: string | null): string | undefined => {
    if (!url) return undefined;
    if (url.startsWith('http') || url.startsWith('blob:')) return url;
    return `${API_BASE}${url}`;
};
