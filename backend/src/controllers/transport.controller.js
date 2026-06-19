/**
 * Transport Controller
 * Handles Bus & Train schedule search and booking operations.
 */
const ResponseUtil = require('../utils/response.util');
const NotificationService = require('../services/notification.service');
const crypto = require('crypto');
const { fetchLiveTrains, getStationCities } = require('../services/sntf.service');

class TransportController {
    constructor({ db }) {
        this.db = db;
    }

    searchSchedules = async (req, res) => {
        try {
            const { type, from, to, date, seats = 1, page = 1, limit = 50 } = req.query;

            // ── TRAIN: fetch LIVE results from SNTF.dz ──────────────
            if (type === 'train' && from && to && date) {
                try {
                    console.log(`[Transport] Live SNTF search: ${from} → ${to} on ${date}`);
                    const liveTrains = await fetchLiveTrains(from, to, date);

                    if (liveTrains.length > 0) {
                        return ResponseUtil.success(res, {
                            results: liveTrains,
                            empty: false,
                            source: 'sntf_live',
                            pagination: { page: 1, limit: liveTrains.length, total: liveTrains.length, totalPages: 1 },
                        }, `${liveTrains.length} trains trouvés via SNTF`);
                    }

                    // If SNTF returned nothing, fall through to DB search
                    console.log('[Transport] SNTF returned 0 results, falling back to DB');
                } catch (sntfErr) {
                    console.error('[Transport] SNTF live search failed, falling back to DB:', sntfErr.message);
                }
            }

            // ── BUS / fallback: query the database ──────────────────
            let query = this.db('transport_schedules')
                .where('is_available', true)
                .where('departure_time', '>', new Date());

            if (type) query = query.where('type', type);
            if (from) query = query.where('from_city', 'ILIKE', `%${from}%`);
            if (to) query = query.where('to_city', 'ILIKE', `%${to}%`);
            if (date) query = query.whereRaw('DATE(departure_time) = ?', [date]);
            if (seats) {
                query = query.where(function () {
                    this.where('seats_available', '>=', parseInt(seats)).orWhereNull('seats_available');
                });
            }

            const countQuery = query.clone().count('* as count').first();
            const total = parseInt((await countQuery)?.count || 0);
            const offset = (parseInt(page) - 1) * parseInt(limit);

            const results = await query.orderBy('departure_time', 'asc').limit(parseInt(limit)).offset(offset).select('*');

            if (results.length === 0) {
                return ResponseUtil.success(res, { results: [], empty: true, message: 'Aucun départ trouvé pour cette recherche', pagination: { page: parseInt(page), limit: parseInt(limit), total: 0, totalPages: 0 } }, 'Aucun départ trouvé');
            }

            return ResponseUtil.success(res, { results, empty: false, pagination: { page: parseInt(page), limit: parseInt(limit), total, totalPages: Math.ceil(total / parseInt(limit)) } }, 'Schedules retrieved');
        } catch (error) {
            console.error('[TransportController.searchSchedules]', error);
            return ResponseUtil.error(res, 'Échec de la recherche de trajets');
        }
    };

    getScheduleById = async (req, res) => {
        try {
            const schedule = await this.db('transport_schedules').where({ id: req.params.id }).first();
            if (!schedule) return ResponseUtil.notFound(res, 'Trajet introuvable');
            return ResponseUtil.success(res, schedule, 'Schedule retrieved');
        } catch (error) {
            console.error('[TransportController.getScheduleById]', error);
            return ResponseUtil.error(res, 'Échec de la récupération du trajet');
        }
    };

    bookSchedule = async (req, res) => {
        try {
            const { schedule_id, seats = 1, payment_method = 'cash' } = req.body;
            if (!schedule_id) return ResponseUtil.badRequest(res, 'schedule_id est requis');
            const numSeats = parseInt(seats);
            if (numSeats <= 0 || numSeats > 10) return ResponseUtil.badRequest(res, 'Nombre de places invalide (1-10)');

            const result = await this.db.transaction(async (trx) => {
                const schedule = await trx('transport_schedules').where({ id: schedule_id }).forUpdate().first();
                if (!schedule) throw new Error('SCHEDULE_NOT_FOUND');
                if (!schedule.is_available) throw new Error('SCHEDULE_UNAVAILABLE');
                if (new Date(schedule.departure_time) <= new Date()) throw new Error('SCHEDULE_DEPARTED');
                if (schedule.seats_available !== null && schedule.seats_available < numSeats) throw new Error('NOT_ENOUGH_SEATS');

                const unitPrice = parseFloat(schedule.price) || 0;
                const totalPrice = unitPrice * numSeats;

                // Wallet payment
                let walletDebit = null;
                if (payment_method === 'wallet') {
                    let wallet = await trx('wallets').where({ user_id: req.user.userId }).forUpdate().first();
                    if (!wallet) { [wallet] = await trx('wallets').insert({ user_id: req.user.userId }).returning('*'); }
                    const currentBalance = parseFloat(wallet.balance || 0);
                    if (currentBalance < totalPrice) throw new Error('INSUFFICIENT_BALANCE');
                    const newBalance = currentBalance - totalPrice;
                    await trx('wallets').where({ id: wallet.id }).update({ balance: newBalance, updated_at: new Date() });
                    walletDebit = { walletId: wallet.id, amount: totalPrice, newBalance };
                }

                // Generate reference
                const prefix = schedule.type === 'train' ? 'TR' : 'BS';
                const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
                const bookingReference = `${prefix}-${randomPart}`;

                // QR data
                const ticketQrData = JSON.stringify({ ref: bookingReference, type: schedule.type, from: schedule.from_city, to: schedule.to_city, fromStation: schedule.from_station, toStation: schedule.to_station, departure: schedule.departure_time, arrival: schedule.arrival_time, seats: numSeats, totalPrice, company: schedule.company_name, trainClass: schedule.train_class, bookedAt: new Date().toISOString() });

                const [booking] = await trx('transport_bookings').insert({ user_id: req.user.userId, schedule_id, seats_booked: numSeats, total_price: totalPrice, status: 'confirmed', booking_reference: bookingReference, payment_method, ticket_qr_data: ticketQrData }).returning('*');

                if (walletDebit) {
                    await trx('wallet_transactions').insert({ wallet_id: walletDebit.walletId, type: 'booking_debit', amount: -walletDebit.amount, balance_after: walletDebit.newBalance, description: `Réservation ${schedule.type === 'train' ? 'train' : 'bus'} ${schedule.from_city} → ${schedule.to_city}`, reference_id: booking.id, reference_type: 'transport_booking' });
                }

                // 12% platform commission
                const commission = Math.round(totalPrice * 0.12);
                if (commission > 0) {
                    // Find or create platform wallet (user_id = null convention or a dedicated admin user)
                    await trx('wallet_transactions').insert({
                        wallet_id: walletDebit ? walletDebit.walletId : null,
                        type: 'transport_commission',
                        amount: commission,
                        balance_after: 0,
                        description: `Commission 12% transport ${schedule.type} ${schedule.from_city} → ${schedule.to_city} (Réf: ${bookingReference})`,
                        reference_id: booking.id,
                        reference_type: 'transport_booking',
                    }).catch(() => {}); // Non-critical — don't fail booking if commission insert fails
                }

                if (schedule.seats_available !== null) {
                    await trx('transport_schedules').where({ id: schedule_id }).update({ seats_available: Math.max(0, schedule.seats_available - numSeats), updated_at: new Date() });
                }

                return { booking, schedule, commission };
            });

            // Notification
            try {
                const s = result.schedule;
                const typeLabel = s.type === 'train' ? '🚂 Train' : '🚌 Bus';
                await NotificationService.dispatch(this.db, { userId: req.user.userId, type: 'transport_booking_confirmed', title: `${typeLabel} — Réservation confirmée`, message: `Votre billet ${s.from_city} → ${s.to_city} (Réf: ${result.booking.booking_reference}) est confirmé.`, data: { bookingId: result.booking.id, bookingReference: result.booking.booking_reference, scheduleId: s.id }, actionUrl: '/transport/my-bookings' });
            } catch (e) { console.error('[TransportController] Notification failed:', e.message); }

            ResponseUtil.created(res, { booking: result.booking, schedule: result.schedule }, 'Réservation confirmée avec succès');
        } catch (error) {
            console.error('[TransportController.bookSchedule]', error);
            if (error.message === 'SCHEDULE_NOT_FOUND') return ResponseUtil.notFound(res, 'Trajet introuvable');
            if (error.message === 'SCHEDULE_UNAVAILABLE') return ResponseUtil.badRequest(res, 'Ce trajet n\'est plus disponible');
            if (error.message === 'SCHEDULE_DEPARTED') return ResponseUtil.badRequest(res, 'Ce trajet a déjà démarré');
            if (error.message === 'NOT_ENOUGH_SEATS') return ResponseUtil.badRequest(res, 'Pas assez de places disponibles');
            if (error.message === 'INSUFFICIENT_BALANCE') return ResponseUtil.badRequest(res, 'Solde insuffisant');
            ResponseUtil.error(res, 'Échec de la réservation : ' + error.message);
        }
    };

    getMyTransportBookings = async (req, res) => {
        try {
            const { status, page = 1, limit = 20 } = req.query;
            const offset = (parseInt(page) - 1) * parseInt(limit);

            let query = this.db('transport_bookings as tb')
                .join('transport_schedules as ts', 'tb.schedule_id', 'ts.id')
                .where('tb.user_id', req.user.userId)
                .select('tb.id', 'tb.user_id', 'tb.schedule_id', 'tb.seats_booked', 'tb.total_price', 'tb.status', 'tb.booking_reference', 'tb.payment_method', 'tb.ticket_qr_data', 'tb.created_at as booked_at', 'ts.type', 'ts.from_city', 'ts.to_city', 'ts.from_station', 'ts.to_station', 'ts.departure_time', 'ts.arrival_time', 'ts.duration_minutes', 'ts.price as unit_price', 'ts.company_name', 'ts.train_class');

            if (status) query = query.where('tb.status', status);

            const bookings = await query.orderBy('ts.departure_time', 'desc').limit(parseInt(limit)).offset(offset);
            return ResponseUtil.success(res, bookings, 'Transport bookings retrieved');
        } catch (error) {
            console.error('[TransportController.getMyTransportBookings]', error);
            return ResponseUtil.error(res, 'Échec de la récupération des réservations');
        }
    };

    cancelBooking = async (req, res) => {
        try {
            const result = await this.db.transaction(async (trx) => {
                const booking = await trx('transport_bookings').where({ id: req.params.id, user_id: req.user.userId }).forUpdate().first();
                if (!booking) throw new Error('BOOKING_NOT_FOUND');
                if (booking.status === 'cancelled') throw new Error('ALREADY_CANCELLED');

                const schedule = await trx('transport_schedules').where({ id: booking.schedule_id }).first();
                if (!schedule) throw new Error('SCHEDULE_NOT_FOUND');

                const twoHoursFromNow = new Date(Date.now() + 2 * 60 * 60 * 1000);
                if (new Date(schedule.departure_time) <= twoHoursFromNow) throw new Error('TOO_LATE_TO_CANCEL');

                const [updated] = await trx('transport_bookings').where({ id: req.params.id }).update({ status: 'cancelled', updated_at: new Date() }).returning('*');

                if (schedule.seats_available !== null) {
                    await trx('transport_schedules').where({ id: booking.schedule_id }).increment('seats_available', booking.seats_booked).update({ updated_at: new Date() });
                }

                if (booking.payment_method === 'wallet') {
                    let wallet = await trx('wallets').where({ user_id: req.user.userId }).forUpdate().first();
                    if (wallet) {
                        const newBalance = parseFloat(wallet.balance || 0) + parseFloat(booking.total_price);
                        await trx('wallets').where({ id: wallet.id }).update({ balance: newBalance, updated_at: new Date() });
                        await trx('wallet_transactions').insert({ wallet_id: wallet.id, type: 'booking_refund', amount: parseFloat(booking.total_price), balance_after: newBalance, description: `Remboursement ${schedule.type === 'train' ? 'train' : 'bus'} ${schedule.from_city} → ${schedule.to_city}`, reference_id: booking.id, reference_type: 'transport_booking' });
                    }
                }

                return { booking: updated, schedule };
            });

            try {
                const s = result.schedule;
                const typeLabel = s.type === 'train' ? '🚂 Train' : '🚌 Bus';
                await NotificationService.dispatch(this.db, { userId: req.user.userId, type: 'transport_booking_cancelled', title: `${typeLabel} — Réservation annulée`, message: `Votre réservation ${s.from_city} → ${s.to_city} (Réf: ${result.booking.booking_reference}) a été annulée et remboursée.`, data: { bookingId: result.booking.id }, actionUrl: '/transport/my-bookings' });
            } catch (e) { console.error('[TransportController] Cancel notification failed:', e.message); }

            ResponseUtil.success(res, result.booking, 'Réservation annulée avec succès');
        } catch (error) {
            console.error('[TransportController.cancelBooking]', error);
            if (error.message === 'BOOKING_NOT_FOUND') return ResponseUtil.notFound(res, 'Réservation introuvable');
            if (error.message === 'ALREADY_CANCELLED') return ResponseUtil.badRequest(res, 'Cette réservation est déjà annulée');
            if (error.message === 'SCHEDULE_NOT_FOUND') return ResponseUtil.notFound(res, 'Trajet associé introuvable');
            if (error.message === 'TOO_LATE_TO_CANCEL') return ResponseUtil.badRequest(res, 'Annulation impossible : le départ est dans moins de 2 heures');
            ResponseUtil.error(res, 'Échec de l\'annulation : ' + error.message);
        }
    };

    // ─── Admin Endpoints ──────────────────────────────────────────

    /** GET /admin/transport/schedules — list all schedules with filters */
    adminGetSchedules = async (req, res) => {
        try {
            const { type, city, date, available, page = 1, limit = 50 } = req.query;
            const offset = (parseInt(page) - 1) * parseInt(limit);

            let query = this.db('transport_schedules');
            if (type) query = query.where('type', type);
            if (city) query = query.where(function () { this.where('from_city', 'ILIKE', `%${city}%`).orWhere('to_city', 'ILIKE', `%${city}%`); });
            if (date) query = query.whereRaw('DATE(departure_time) = ?', [date]);
            if (available === 'true') query = query.where('is_available', true);
            if (available === 'false') query = query.where('is_available', false);

            const total = parseInt((await query.clone().count('* as count').first())?.count || 0);
            const schedules = await query.orderBy('departure_time', 'desc').limit(parseInt(limit)).offset(offset).select('*');

            return ResponseUtil.success(res, { schedules, pagination: { page: parseInt(page), limit: parseInt(limit), total, totalPages: Math.ceil(total / parseInt(limit)) } });
        } catch (error) {
            console.error('[TransportController.adminGetSchedules]', error);
            return ResponseUtil.error(res, 'Échec de la récupération des horaires');
        }
    };

    /** GET /admin/transport/bookings — list all transport bookings */
    adminGetBookings = async (req, res) => {
        try {
            const { status, type, page = 1, limit = 50 } = req.query;
            const offset = (parseInt(page) - 1) * parseInt(limit);

            let query = this.db('transport_bookings as tb')
                .join('transport_schedules as ts', 'tb.schedule_id', 'ts.id')
                .join('users as u', 'tb.user_id', 'u.id')
                .select('tb.*', 'ts.type', 'ts.from_city', 'ts.to_city', 'ts.departure_time', 'ts.arrival_time', 'ts.company_name', 'ts.train_class', 'u.first_name as user_first_name', 'u.last_name as user_last_name', 'u.phone as user_phone');

            if (status) query = query.where('tb.status', status);
            if (type) query = query.where('ts.type', type);

            const total = parseInt((await query.clone().count('* as count').first())?.count || 0);
            const bookings = await query.orderBy('tb.created_at', 'desc').limit(parseInt(limit)).offset(offset);

            return ResponseUtil.success(res, { bookings, total, pagination: { page: parseInt(page), limit: parseInt(limit), total, totalPages: Math.ceil(total / parseInt(limit)) } });
        } catch (error) {
            console.error('[TransportController.adminGetBookings]', error);
            return ResponseUtil.error(res, 'Échec de la récupération des réservations');
        }
    };

    /** PATCH /admin/transport/schedules/:id/toggle — mark available/unavailable */
    adminToggleSchedule = async (req, res) => {
        try {
            const schedule = await this.db('transport_schedules').where({ id: req.params.id }).first();
            if (!schedule) return ResponseUtil.notFound(res, 'Horaire introuvable');

            const [updated] = await this.db('transport_schedules').where({ id: req.params.id }).update({ is_available: !schedule.is_available, updated_at: new Date() }).returning('*');

            return ResponseUtil.success(res, updated, `Horaire ${updated.is_available ? 'activé' : 'désactivé'}`);
        } catch (error) {
            console.error('[TransportController.adminToggleSchedule]', error);
            return ResponseUtil.error(res, 'Échec de la mise à jour');
        }
    };

    /** GET /admin/transport/stats — transport dashboard stats */
    adminGetStats = async (req, res) => {
        try {
            const today = new Date();
            today.setHours(0, 0, 0, 0);

            const [busToday] = await this.db('transport_bookings as tb')
                .join('transport_schedules as ts', 'tb.schedule_id', 'ts.id')
                .where('ts.type', 'bus').where('tb.status', 'confirmed').where('tb.created_at', '>=', today)
                .count('* as count').select();

            const [trainToday] = await this.db('transport_bookings as tb')
                .join('transport_schedules as ts', 'tb.schedule_id', 'ts.id')
                .where('ts.type', 'train').where('tb.status', 'confirmed').where('tb.created_at', '>=', today)
                .count('* as count').select();

            const [totalSchedules] = await this.db('transport_schedules').count('* as count');
            const [activeSchedules] = await this.db('transport_schedules').where('is_available', true).where('departure_time', '>', new Date()).count('* as count');

            const [totalBookings] = await this.db('transport_bookings').count('* as count');
            const [confirmedBookings] = await this.db('transport_bookings').where('status', 'confirmed').count('* as count');

            // Revenue from 12% commission
            const commissionResult = await this.db('wallet_transactions')
                .where('type', 'transport_commission')
                .sum('amount as total');
            const totalCommission = parseFloat(commissionResult[0]?.total || 0);

            // Today's commission
            const todayCommission = await this.db('wallet_transactions')
                .where('type', 'transport_commission')
                .where('created_at', '>=', today)
                .sum('amount as total');
            const todayCommissionTotal = parseFloat(todayCommission[0]?.total || 0);

            return ResponseUtil.success(res, {
                busBookingsToday: parseInt(busToday?.count || 0),
                trainBookingsToday: parseInt(trainToday?.count || 0),
                totalSchedules: parseInt(totalSchedules?.count || 0),
                activeSchedules: parseInt(activeSchedules?.count || 0),
                totalBookings: parseInt(totalBookings?.count || 0),
                confirmedBookings: parseInt(confirmedBookings?.count || 0),
                totalCommission,
                todayCommission: todayCommissionTotal,
            });
        } catch (error) {
            console.error('[TransportController.adminGetStats]', error);
            return ResponseUtil.error(res, 'Échec de la récupération des statistiques');
        }
    };

    /** POST /admin/transport/scrape — trigger scraper manually */
    adminTriggerScrape = async (_req, res) => {
        try {
            const db = this.db;
            const winston = require('winston');

            // Create a simple logger for the scrapers
            const logger = winston.createLogger({
                level: 'info',
                format: winston.format.combine(
                    winston.format.timestamp(),
                    winston.format.simple()
                ),
                transports: [new winston.transports.Console()],
            });

            // Import the actual scrapers
            const { scrapeSogral } = require('../../scraper/scrapers/sogral.scraper');
            const { scrapeSntf } = require('../../scraper/scrapers/sntf.scraper');

            logger.info('[AdminScrape] Starting live scraping...');

            // Clear ALL existing schedules (remove seed/static data)
            const deleted = await db('transport_schedules').del();
            logger.info(`[AdminScrape] Cleared ${deleted} old schedules`);

            let busCount = 0;
            let trainCount = 0;

            // ── Run SOGRAL scraper (bus) ─────────────────────────────
            try {
                logger.info('[AdminScrape] Running SOGRAL bus scraper...');
                const busSchedules = await scrapeSogral(logger);
                if (busSchedules && busSchedules.length > 0) {
                    for (let i = 0; i < busSchedules.length; i += 100) {
                        const batch = busSchedules.slice(i, i + 100).map(s => ({
                            type: s.type || 'bus',
                            from_city: s.from_city,
                            to_city: s.to_city,
                            from_station: s.from_station || null,
                            to_station: s.to_station || null,
                            departure_time: s.departure_time,
                            arrival_time: s.arrival_time || null,
                            duration_minutes: s.duration_minutes || null,
                            price: s.price || null,
                            company_name: s.company_name || 'SOGRAL',
                            train_class: null,
                            seats_available: s.seats_available || null,
                            is_available: true,
                            scraped_at: new Date().toISOString(),
                            raw_data: JSON.stringify(s.raw_data || {}),
                        }));
                        await db('transport_schedules').insert(batch);
                    }
                    busCount = busSchedules.length;
                    logger.info(`[AdminScrape] SOGRAL: ${busCount} bus schedules saved`);
                }
            } catch (err) {
                logger.error(`[AdminScrape] SOGRAL scraper error: ${err.message}`);
            }

            // ── Run SNTF scraper (train) ────────────────────────────
            try {
                logger.info('[AdminScrape] Running SNTF train scraper...');
                const trainSchedules = await scrapeSntf(logger);
                if (trainSchedules && trainSchedules.length > 0) {
                    for (let i = 0; i < trainSchedules.length; i += 100) {
                        const batch = trainSchedules.slice(i, i + 100).map(s => ({
                            type: 'train',
                            from_city: s.from_city,
                            to_city: s.to_city,
                            from_station: s.from_station || null,
                            to_station: s.to_station || null,
                            departure_time: s.departure_time,
                            arrival_time: s.arrival_time || null,
                            duration_minutes: s.duration_minutes || null,
                            price: s.price || null,
                            company_name: s.company_name || 'SNTF',
                            train_class: s.train_class || null,
                            seats_available: s.seats_available || null,
                            is_available: true,
                            scraped_at: new Date().toISOString(),
                            raw_data: JSON.stringify(s.raw_data || {}),
                        }));
                        await db('transport_schedules').insert(batch);
                    }
                    trainCount = trainSchedules.length;
                    logger.info(`[AdminScrape] SNTF: ${trainCount} train schedules saved`);
                }
            } catch (err) {
                logger.error(`[AdminScrape] SNTF scraper error: ${err.message}`);
            }

            const total = busCount + trainCount;
            return ResponseUtil.success(res, {
                triggered: true,
                inserted: total,
                bus: busCount,
                train: trainCount,
                message: `Scraping terminé: ${busCount} bus (SOGRAL) + ${trainCount} trains (SNTF) = ${total} horaires importés.`,
            }, 'Scraping terminé');
        } catch (err) {
            console.error('[adminTriggerScrape] error:', err);
            return ResponseUtil.error(res, 'Erreur lors du scraping', 500);
        }
    };
}

module.exports = TransportController;
