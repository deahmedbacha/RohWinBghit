/**
 * Support Controller — in-app help tickets
 */
const logger = require('../config/logger');
const ResponseUtil = require('../utils/response.util');

class SupportController {
    constructor({ db }) {
        this.db = db;
    }

    createTicket = async (req, res) => {
        try {
            const { subject, message } = req.body;
            const [ticket] = await this.db('support_tickets')
                .insert({
                    user_id: req.user.userId,
                    subject,
                    message,
                    status: 'open',
                    created_at: new Date(),
                    updated_at: new Date(),
                })
                .returning('*');

            ResponseUtil.created(res, { ticket: this._format(ticket) }, 'Ticket submitted');
        } catch (error) {
            logger.error('createTicket error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to submit ticket');
        }
    };

    listMyTickets = async (req, res) => {
        try {
            const rows = await this.db('support_tickets')
                .where({ user_id: req.user.userId })
                .orderBy('created_at', 'desc')
                .limit(100);

            ResponseUtil.success(res, { tickets: rows.map(this._format) }, 'Tickets retrieved');
        } catch (error) {
            logger.error('listMyTickets error', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to list tickets');
        }
    };

    _format(row) {
        return {
            id: row.id,
            subject: row.subject,
            message: row.message,
            status: row.status,
            adminResponse: row.admin_response,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
        };
    }
}

module.exports = SupportController;
