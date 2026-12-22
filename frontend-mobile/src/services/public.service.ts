import http from './http'

export const wilayasApi = {
    getAll: () => http.get('/wilayas'),

    getByCode: (code: number) => http.get(`/wilayas/${code}`),

    search: (query: string) => http.get('/wilayas/search', { params: { q: query } }),

    getPopular: () => http.get('/wilayas/popular'),
}
