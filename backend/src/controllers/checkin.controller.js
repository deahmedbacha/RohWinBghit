/**
 * Check-in Controller — QR ticket + mutual face verification at trip start.
 *
 * Flow: 30 min before departure the passenger's ticket QR exposes a server
 * token (GET /ticket-token/:bookingId). The driver scans it (POST /scan),
 * then each party points their camera at the OTHER person's face
 * (POST /:bookingId/verify-face): the frame's embedding is compared against
 * the peer's stored KYC selfie embedding. When both sides match, the booking
 * is checked in and the driver may start the trip.
 */
const ResponseUtil = require('../utils/response.util');
const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const crypto = require('crypto');
const NotificationService = require('../services/notification.service');
const { emit } = require('../services/matching.service');

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8001';

const QR_WINDOW_MS = 30 * 60 * 1000;        // QR available 30 min before departure
const TOKEN_GRACE_MS = 2 * 60 * 60 * 1000;  // token stays valid until departure + 2h

// Same calibrated raw-cosine threshold as the KYC flow (antelopev2:
// genuine ~0.63, impostor ~0.135)
const MATCH_RAW_THRESHOLD = 0.35;

function cosineSim(a, b) {
    let dot = 0, na = 0, nb = 0;
    for (let i = 0; i < a.length; i++) {
        dot += a[i] * b[i];
        na += a[i] * a[i];
        nb += b[i] * b[i];
    }
    return dot / (Math.sqrt(na) * Math.sqrt(nb) + 1e-10);
}

class CheckinController {
    constructor({ db }) {
        this.db = db;
        this._selfieEmbCache = new Map();
        // consecutive matched frames per (booking, side) — a single grazing
        // frame must not be enough to persist a verification
        this._matchStreak = new Map();
    }

    // Verified KYC selfie embedding (memory cache, then DB)
    _getSelfieEmbedding = async (userId) => {
        const cached = this._selfieEmbCache.get(userId);
        if (cached) return cached;

        const row = await this.db('face_embeddings')
            .where({ user_id: userId, source: 'selfie' })
            .orderBy('created_at', 'desc')
            .first();
        if (!row?.embedding) return null;

        const buf = row.embedding;
        const f32 = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
        this._selfieEmbCache.set(userId, f32);
        return f32;
    };

    _publicUser = (u) => ({
        id: u.id,
        name: `${u.first_name} ${u.last_name}`,
        photo: u.avatar_url || null,
    });

    // ─────────────────────────────────────────────────────────────
    // GET /checkin/ticket-token/:bookingId  (passenger)
    // ─────────────────────────────────────────────────────────────
    getTicketToken = async (req, res) => {
        try {
            const booking = await this.db('bookings')
                .where({ id: req.params.bookingId, passenger_id: req.user.userId })
                .first();
            if (!booking) return ResponseUtil.notFound(res, 'Réservation non trouvée');
            if (booking.status !== 'confirmed') {
                return ResponseUtil.error(res, 'Le billet est disponible une fois la réservation confirmée.', 400, { code: 'BOOKING_NOT_CONFIRMED' });
            }

            const trip = await this.db('trips').where({ id: booking.trip_id }).first();
            // NOTE: a fully-booked trip is stored as status='completed' (bookings
            // controller reuses that status to hide full trips from search), so
            // 'completed' before departure means FULL, not finished. The time
            // window below (departure + 2h) is what actually closes the ticket.
            if (!trip || trip.status === 'cancelled') {
                return ResponseUtil.error(res, 'Ce trajet n\'est plus actif.', 400, { code: 'TRIP_INACTIVE' });
            }

            const state = {
                checkedInAt: booking.checked_in_at,
                driverFaceVerifiedAt: booking.driver_face_verified_at,
                passengerFaceVerifiedAt: booking.passenger_face_verified_at,
                tripStatus: trip.status,
            };

            if (booking.checked_in_at) {
                return ResponseUtil.success(res, { available: false, ...state }, 'Déjà embarqué');
            }

            const departure = new Date(trip.departure_time).getTime();
            const now = Date.now();
            const opensAt = departure - QR_WINDOW_MS;
            const closesAt = departure + TOKEN_GRACE_MS;

            if (now < opensAt) {
                return ResponseUtil.success(res, {
                    available: false,
                    availableAt: new Date(opensAt).toISOString(),
                    ...state,
                }, 'QR pas encore disponible');
            }
            if (now > closesAt) {
                return ResponseUtil.success(res, { available: false, expired: true, ...state }, 'Fenêtre d\'embarquement passée');
            }

            // Idempotent token: reuse so a QR already on screen stays scannable
            let token = booking.checkin_token;
            const expiresAt = new Date(closesAt);
            if (!token || !booking.checkin_token_expires_at || new Date(booking.checkin_token_expires_at).getTime() < now) {
                token = crypto.randomBytes(24).toString('base64url');
                await this.db('bookings').where({ id: booking.id }).update({
                    checkin_token: token,
                    checkin_token_expires_at: expiresAt,
                    updated_at: new Date(),
                });
            }

            return ResponseUtil.success(res, {
                available: true,
                token,
                expiresAt: expiresAt.toISOString(),
                ...state,
            }, 'Jeton d\'embarquement');
        } catch (error) {
            console.error('[Checkin] getTicketToken error:', error);
            ResponseUtil.error(res, 'Impossible de générer le billet');
        }
    };

    // ─────────────────────────────────────────────────────────────
    // POST /checkin/scan  { token }  (driver)
    // ─────────────────────────────────────────────────────────────
    scan = async (req, res) => {
        try {
            const { token } = req.body || {};
            if (!token) return ResponseUtil.error(res, 'Jeton requis', 400);

            const booking = await this.db('bookings').where({ checkin_token: token }).first();
            if (!booking) return ResponseUtil.error(res, 'QR code invalide ou expiré.', 404, { code: 'INVALID_TOKEN' });

            const trip = await this.db('trips').where({ id: booking.trip_id }).first();
            if (!trip || trip.driver_id !== req.user.userId) {
                return ResponseUtil.error(res, 'Ce billet n\'appartient pas à l\'un de vos trajets.', 403, { code: 'NOT_YOUR_TRIP' });
            }
            if (booking.checkin_token_expires_at && new Date(booking.checkin_token_expires_at).getTime() < Date.now()) {
                return ResponseUtil.error(res, 'QR code expiré.', 400, { code: 'TOKEN_EXPIRED' });
            }
            if (booking.status !== 'confirmed') {
                return ResponseUtil.error(res, 'Cette réservation n\'est pas confirmée.', 400, { code: 'BOOKING_NOT_CONFIRMED' });
            }
            // Accept 'active', full trips ('completed' = full before departure)
            // and 'in_progress' (late boarding / waypoint pickups). The token
            // expiry already bounds this to departure + 2h.
            if (trip.status === 'cancelled') {
                return ResponseUtil.error(res, 'Ce trajet a été annulé.', 400, { code: 'TRIP_NOT_ACTIVE' });
            }

            const passenger = await this.db('users').where({ id: booking.passenger_id }).first();
            const driver = await this.db('users').where({ id: trip.driver_id }).first();

            if (booking.checked_in_at) {
                return ResponseUtil.success(res, {
                    alreadyCheckedIn: true,
                    bookingId: booking.id,
                    passenger: this._publicUser(passenger),
                }, 'Passager déjà embarqué');
            }

            // Both parties need a verified face on file — no QR-only fallback
            const [passengerEmb, driverEmb] = await Promise.all([
                this._getSelfieEmbedding(booking.passenger_id),
                this._getSelfieEmbedding(trip.driver_id),
            ]);
            if (!passengerEmb) {
                return ResponseUtil.error(res, 'Le passager doit d\'abord vérifier son identité dans l\'application.', 403, { code: 'NO_FACE_EMBEDDING', who: 'passenger' });
            }
            if (!driverEmb) {
                return ResponseUtil.error(res, 'Vous devez d\'abord vérifier votre identité avant d\'embarquer des passagers.', 403, { code: 'NO_FACE_EMBEDDING', who: 'driver' });
            }

            // Notify the passenger so their app opens the face-scan screen
            emit(booking.passenger_id, 'checkin:started', {
                bookingId: booking.id,
                tripId: trip.id,
                driver: this._publicUser(driver),
            });
            NotificationService.dispatch(this.db, {
                userId: booking.passenger_id,
                type: 'system',
                title: 'Embarquement',
                message: `${driver.first_name} a scanné votre billet — vérifiez son visage pour embarquer.`,
                data: { bookingId: booking.id, tripId: trip.id, kind: 'checkin_started' },
            }).catch((e) => console.error('[Checkin] notify error:', e.message));

            return ResponseUtil.success(res, {
                bookingId: booking.id,
                tripId: trip.id,
                passenger: this._publicUser(passenger),
                driverFaceVerifiedAt: booking.driver_face_verified_at,
                passengerFaceVerifiedAt: booking.passenger_face_verified_at,
            }, 'Billet scanné — vérification mutuelle des visages');
        } catch (error) {
            console.error('[Checkin] scan error:', error);
            ResponseUtil.error(res, 'Échec du scan du billet');
        }
    };

    // ─────────────────────────────────────────────────────────────
    // POST /checkin/:bookingId/verify-face   multipart 'image'
    // Role derived from the caller: driver verifies the PASSENGER's
    // face, passenger verifies the DRIVER's face.
    // ─────────────────────────────────────────────────────────────
    verifyFace = async (req, res) => {
        const framePath = req.file?.path;
        const cleanup = () => { if (framePath) fs.unlink(framePath, () => {}); };
        try {
            if (!framePath) return ResponseUtil.error(res, 'Image requise', 400);

            const booking = await this.db('bookings').where({ id: req.params.bookingId }).first();
            if (!booking) { cleanup(); return ResponseUtil.notFound(res, 'Réservation non trouvée'); }
            const trip = await this.db('trips').where({ id: booking.trip_id }).first();

            const uid = req.user.userId;
            const isDriver = trip?.driver_id === uid;
            const isPassenger = booking.passenger_id === uid;
            if (!isDriver && !isPassenger) {
                cleanup();
                return ResponseUtil.error(res, 'Vous ne participez pas à cette réservation.', 403);
            }

            // Already fully checked in — nothing left to verify
            if (booking.checked_in_at) {
                cleanup();
                return ResponseUtil.success(res, { sideVerified: true, bothVerified: true, matched: true }, 'Déjà embarqué');
            }

            // A scan session must be active (token issued and unexpired)
            if (!booking.checkin_token || (booking.checkin_token_expires_at && new Date(booking.checkin_token_expires_at).getTime() < Date.now())) {
                cleanup();
                return ResponseUtil.error(res, 'Aucune session d\'embarquement active — rescannez le billet.', 400, { code: 'NO_ACTIVE_SESSION' });
            }

            const sideColumn = isDriver ? 'driver_face_verified_at' : 'passenger_face_verified_at';
            const otherColumn = isDriver ? 'passenger_face_verified_at' : 'driver_face_verified_at';

            // This side already verified — let the client move on
            if (booking[sideColumn]) {
                cleanup();
                return ResponseUtil.success(res, {
                    sideVerified: true,
                    bothVerified: !!booking[otherColumn],
                    matched: true,
                }, 'Côté déjà vérifié');
            }

            // The face being scanned belongs to the OTHER party
            const targetUserId = isDriver ? booking.passenger_id : trip.driver_id;
            const targetEmb = await this._getSelfieEmbedding(targetUserId);
            if (!targetEmb) {
                cleanup();
                return ResponseUtil.error(res, 'Aucun visage vérifié en base pour cette personne.', 403, {
                    code: 'NO_FACE_EMBEDDING',
                    who: isDriver ? 'passenger' : 'driver',
                });
            }

            // ── AI: embed the frame ──
            let faceDetected = false, live = null, matchRaw = null;
            try {
                const form = new FormData();
                form.append('image', fs.createReadStream(framePath));
                const aiRes = await axios.post(`${AI_SERVICE_URL}/check-liveness`, form, {
                    headers: { ...form.getHeaders(), 'X-Internal-Secret': process.env.AI_INTERNAL_SECRET || '' },
                    timeout: 15000,
                });
                const data = aiRes.data;
                faceDetected = !!data.face_detected;
                // FAS is calibrated for front-camera selfies; here the camera films
                // another person at arm's length — advisory only, never blocking
                live = data.live ?? null;
                if (faceDetected && Array.isArray(data.embedding)) {
                    matchRaw = cosineSim(Float32Array.from(data.embedding), targetEmb);
                }
            } catch (aiError) {
                cleanup();
                if (process.env.MOCK_AI === 'true') {
                    console.warn('[Checkin] MOCK_AI fallback used for verify-face!');
                    faceDetected = true; live = true; matchRaw = 0.99;
                } else {
                    console.error('[Checkin] AI service error:', aiError.message);
                    return ResponseUtil.error(res, 'Service de vérification indisponible', 503);
                }
            }

            const matched = matchRaw !== null && matchRaw >= MATCH_RAW_THRESHOLD;
            const matchScore = matchRaw === null ? null : Math.round((1 / (1 + Math.exp(-12 * (matchRaw - 0.30)))) * 1000) / 1000;
            console.log(`[Checkin] booking=${booking.id} side=${isDriver ? 'driver' : 'passenger'} face=${faceDetected} matchRaw=${matchRaw === null ? '-' : matchRaw.toFixed(3)} matched=${matched}`);

            // Debug evidence: keep every MATCHED frame on disk so "it verified
            // without a face" claims can be checked visually
            if (matched) {
                try {
                    const dbgDir = 'uploads/debug-checkin';
                    if (!fs.existsSync(dbgDir)) fs.mkdirSync(dbgDir, { recursive: true });
                    fs.copyFileSync(framePath, `${dbgDir}/${booking.id.slice(0, 8)}-${isDriver ? 'driver' : 'passenger'}-raw${matchRaw.toFixed(2)}-${Date.now()}.jpg`);
                } catch { /* debug only — never block the flow */ }
            }
            cleanup();

            const streakKey = `${booking.id}:${sideColumn}`;
            if (!matched) {
                this._matchStreak.delete(streakKey);
                return ResponseUtil.success(res, {
                    faceDetected, live, matchRaw, matchScore,
                    matched: false, sideVerified: false, bothVerified: false,
                }, 'Visage non reconnu');
            }

            // Require 2 consecutive matched frames before persisting
            const streak = (this._matchStreak.get(streakKey) || 0) + 1;
            if (streak < 2) {
                this._matchStreak.set(streakKey, streak);
                return ResponseUtil.success(res, {
                    faceDetected, live, matchRaw, matchScore,
                    matched: true, sideVerified: false, bothVerified: false,
                }, 'Visage reconnu — confirmation...');
            }
            this._matchStreak.delete(streakKey);

            // Persist this side; complete the check-in if both sides are done.
            // forUpdate guards the driver/passenger writing at the same moment.
            let bothVerified = false;
            await this.db.transaction(async (trx) => {
                const fresh = await trx('bookings').where({ id: booking.id }).forUpdate().first();
                const patch = { updated_at: new Date() };
                if (!fresh[sideColumn]) patch[sideColumn] = new Date();
                bothVerified = !!(patch[sideColumn] || fresh[sideColumn]) && !!fresh[otherColumn];
                if (bothVerified && !fresh.checked_in_at) {
                    patch.checked_in_at = new Date();
                    patch.checkin_token = null;
                    patch.checkin_token_expires_at = null;
                }
                await trx('bookings').where({ id: booking.id }).update(patch);
            });

            const peerId = isDriver ? booking.passenger_id : trip.driver_id;
            if (bothVerified) {
                for (const userId of [trip.driver_id, booking.passenger_id]) {
                    emit(userId, 'checkin:complete', { bookingId: booking.id, tripId: trip.id });
                }
                NotificationService.dispatch(this.db, {
                    userId: booking.passenger_id,
                    type: 'system',
                    title: 'Embarquement confirmé ✓',
                    message: 'Identités vérifiées mutuellement — bon voyage !',
                    data: { bookingId: booking.id, tripId: trip.id, kind: 'checkin_complete' },
                }).catch(() => {});
            } else {
                emit(peerId, 'checkin:peer-verified', {
                    bookingId: booking.id,
                    side: isDriver ? 'driver' : 'passenger',
                });
            }

            return ResponseUtil.success(res, {
                faceDetected, live, matchRaw, matchScore,
                matched: true, sideVerified: true, bothVerified,
            }, bothVerified ? 'Embarquement confirmé' : 'Visage vérifié');
        } catch (error) {
            cleanup();
            console.error('[Checkin] verifyFace error:', error);
            ResponseUtil.error(res, 'Échec de la vérification du visage');
        }
    };
}

module.exports = CheckinController;
