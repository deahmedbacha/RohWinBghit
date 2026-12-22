/**
 * E2E test for the QR check-in + mutual face verification flow.
 * Run: node test-checkin.js   (backend on :8080, AI service on :8001)
 */
require('dotenv').config();
const axios = require('axios');
const FormDataNode = require('form-data');
const knex = require('knex')(require('./src/config/database'));
const { readDecrypted } = require('./src/utils/secure-file.util');

const base = 'http://localhost:8080/api';
const SELFIE_PATH = 'uploads/verifications/selfie-1781215173146-573701698.jpg';
const REAL_EMB_USER = '3c8b655d-3092-4ad1-8d4b-e9f13b0cb5c3'; // antelopev2-consistent selfie embedding

let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => {
    if (cond) { pass++; console.log(`  ✓ ${name}`); }
    else { fail++; console.log(`  ✗ ${name} ${extra}`); }
};
const api = (token) => axios.create({ baseURL: base, headers: { Authorization: `Bearer ${token}` }, validateStatus: () => true });

async function makeUser(email, role) {
    await axios.post(`${base}/auth/register`, {
        email, password: 'password123', firstName: role === 'driver' ? 'Drv' : 'Pax',
        lastName: 'Checkin', phone: '05' + String(Math.floor(Math.random() * 1e8)).padStart(8, '0'), role,
    }, { validateStatus: () => true });
    const login = await axios.post(`${base}/auth/login`, { email, password: 'password123' });
    const token = login.data?.data?.accessToken || login.data?.data?.token;
    const user = await knex('users').where({ email }).first();
    await knex('users').where({ id: user.id }).update({ identity_status: 'verified' });
    return { id: user.id, token };
}

(async () => {
    const stamp = Date.now();
    const drv = await makeUser(`chkdrv${stamp}@test.com`, 'driver');
    const pax = await makeUser(`chkpax${stamp}@test.com`, 'passenger');
    console.log('users ready');

    // Copy the real antelopev2 selfie embedding to both test users so the
    // stored selfie image will genuinely match both via the real AI service.
    const embRow = await knex('face_embeddings').where({ user_id: REAL_EMB_USER, source: 'selfie' }).first();
    for (const u of [drv, pax]) {
        await knex('face_embeddings').insert({ user_id: u.id, embedding: embRow.embedding, source: 'selfie', quality_score: 0.9 });
    }

    // Verified vehicle for the driver (publish gate)
    await knex('vehicles').insert({
        owner_id: drv.id, make: 'Test', model: 'Checkin', seats: 4,
        license_plate_encrypted: 'x', license_plate_iv: 'x', license_plate_auth_tag: 'x', license_plate_salt: 'x',
        is_verified: true, is_active: true,
    });

    // Trip departing in 2h (outside the 30-min QR window)
    const dep = new Date(Date.now() + 2 * 3600 * 1000);
    const dApi = api(drv.token), pApi = api(pax.token);
    const tripRes = await dApi.post('/trips', {
        fromWilayaId: 16, fromCity: 'Alger', toWilayaId: 31, toCity: 'Oran',
        departureDate: dep.toISOString().slice(0, 10), departureTime: dep.toISOString().slice(11, 16),
        availableSeats: 3, pricePerSeat: 1000, instantBooking: true,
    });
    const trip = tripRes.data?.data?.trip || tripRes.data?.data;
    ok('trip created', tripRes.status === 201 || tripRes.status === 200, JSON.stringify(tripRes.data).slice(0, 200));
    const tripId = trip.id;
    await knex('trips').where({ id: tripId }).update({ status: 'active', departure_time: dep });

    // Booking
    const bookRes = await pApi.post('/bookings', { trip_id: tripId, num_seats: 1 });
    const booking = bookRes.data?.data?.booking || bookRes.data?.data;
    ok('booking created', !!booking?.id, JSON.stringify(bookRes.data).slice(0, 200));
    const bookingId = booking.id;
    await knex('bookings').where({ id: bookingId }).update({ status: 'confirmed' });

    console.log('\n— ticket token gating —');
    let t = await pApi.get(`/checkin/ticket-token/${bookingId}`);
    ok('outside window → available:false + availableAt', t.status === 200 && t.data.data.available === false && !!t.data.data.availableAt);
    t = await dApi.get(`/checkin/ticket-token/${bookingId}`);
    ok('driver cannot fetch passenger ticket', t.status === 404);

    // Move departure into the window
    const soon = new Date(Date.now() + 20 * 60 * 1000);
    await knex('trips').where({ id: tripId }).update({ departure_time: soon });
    t = await pApi.get(`/checkin/ticket-token/${bookingId}`);
    ok('inside window → token issued', t.status === 200 && t.data.data.available === true && !!t.data.data.token);
    const token = t.data.data.token;
    const t2 = await pApi.get(`/checkin/ticket-token/${bookingId}`);
    ok('token idempotent', t2.data.data.token === token);

    console.log('\n— scan —');
    let s = await pApi.post('/checkin/scan', { token });
    ok('non-driver scan → 403', s.status === 403);
    s = await dApi.post('/checkin/scan', { token: 'bogus-token' });
    ok('bogus token → 404', s.status === 404);
    s = await dApi.post('/checkin/scan', { token });
    ok('driver scan ok + passenger info', s.status === 200 && s.data.data.passenger?.id === pax.id, JSON.stringify(s.data).slice(0, 200));

    console.log('\n— face verification (real AI, real selfie) —');
    const selfie = await readDecrypted(SELFIE_PATH);
    const sendFrame = async (who) => {
        const fd = new FormDataNode();
        fd.append('image', selfie, { filename: 'frame.jpg', contentType: 'image/jpeg' });
        return axios.post(`${base}/checkin/${bookingId}/verify-face`, fd, {
            headers: { ...fd.getHeaders(), Authorization: `Bearer ${who.token}` }, validateStatus: () => true, timeout: 30000,
        });
    };
    let v = await sendFrame(drv);
    ok('driver verifies passenger face', v.status === 200 && v.data.data.matched === true && v.data.data.sideVerified === true,
        JSON.stringify(v.data).slice(0, 300));
    ok('not both verified yet', v.data.data.bothVerified === false);
    console.log(`    matchRaw=${v.data.data.matchRaw?.toFixed(3)} live=${v.data.data.live}`);

    let st = await dApi.post(`/trips/${tripId}/start`);
    ok('start before check-in → 400 NO_CHECKED_IN_PASSENGERS', st.status === 400 && JSON.stringify(st.data).includes('NO_CHECKED_IN_PASSENGERS'));

    v = await sendFrame(pax);
    ok('passenger verifies driver face → bothVerified', v.status === 200 && v.data.data.bothVerified === true, JSON.stringify(v.data).slice(0, 300));

    const b = await knex('bookings').where({ id: bookingId }).first();
    ok('checked_in_at set', !!b.checked_in_at);
    ok('token nulled after check-in', b.checkin_token === null);

    v = await sendFrame(drv);
    ok('verify after check-in → fast-path bothVerified', v.status === 200 && v.data.data.bothVerified === true);

    t = await pApi.get(`/checkin/ticket-token/${bookingId}`);
    ok('ticket shows checked-in state', t.data.data.checkedInAt != null && t.data.data.available === false);

    console.log('\n— trip start —');
    st = await pApi.post(`/trips/${tripId}/start`);
    ok('passenger cannot start → 403', st.status === 403);
    st = await dApi.post(`/trips/${tripId}/start`);
    ok('driver starts trip', st.status === 200 && st.data.data.status === 'in_progress', JSON.stringify(st.data).slice(0, 200));
    ok('notCheckedIn empty', Array.isArray(st.data.data.notCheckedIn) && st.data.data.notCheckedIn.length === 0);
    st = await dApi.post(`/trips/${tripId}/start`);
    ok('double start → 400 invalid transition', st.status === 400);

    // Cleanup
    await knex('bookings').where({ id: bookingId }).del();
    await knex('trips').where({ id: tripId }).del();
    await knex('vehicles').where({ owner_id: drv.id }).del();
    await knex('face_embeddings').whereIn('user_id', [drv.id, pax.id]).del();
    await knex('users').whereIn('id', [drv.id, pax.id]).del();
    console.log(`\n${pass} passed, ${fail} failed`);
    process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FATAL', e.message, e.response?.data); process.exit(1); });
