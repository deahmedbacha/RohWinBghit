import http from './http'

export interface SupportTicket {
    id: string
    subject: string
    message: string
    status: 'open' | 'in_progress' | 'resolved' | 'closed'
    adminResponse?: string | null
    createdAt: string
    updatedAt: string
}

export const supportApi = {
    createTicket: (subject: string, message: string) =>
        http.post('/support/ticket', { subject, message }),

    listMyTickets: () => http.get('/support/my-tickets'),
}
