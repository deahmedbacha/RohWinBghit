# Security Audit Fixes — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix all CRITICAL, HIGH, and MEDIUM findings from the April 2026 security audit across Backend, Frontend-Mobile, and Frontend-Web.

**Architecture:** Fixes are grouped by severity then by codebase. Each task is self-contained and independently committable. No new features — only targeted fixes. Tasks 1–6 are CRITICAL/HIGH and should be done before any deployment.

**Tech Stack:** Node.js/Express/Knex (backend), React Native/Expo/Zustand (mobile), React/Vite/Zustand (web), PostgreSQL, Redis, TypeScript.

---

## PHASE 1 — CRITICAL (do before anything else)

---

### Task 1: Remove hardcoded Mapbox secret keys from git-tracked files

**Severity:** CRITICAL
**Files:**
- Modify: `frontend-mobile/app.json`
- Modify: `frontend-mobile/eas.json`

The files `app.json` and `eas.json` are committed to git and contain live Mapbox secret keys (`sk.eyJ…`). These must be revoked immediately on mapbox.com and replaced with EAS environment secrets.

**Step 1: Revoke all three exposed tokens**

Go to https://account.mapbox.com/access-tokens/ and delete/revoke:
- Token in `app.json` line 52: `sk.eyJ1IjoibW9oMTMiLCJhIjoiY21tcXVlc3Ru…`
- Token in `eas.json` line 11: `sk.eyJ1IjoibW9oMTMiLCJhIjoiY21tNzNrcXNh…`
- Token in `eas.json` line 12 (same key, duplicated)

Create two new tokens:
- A **download token** (for native SDK build, secret) — save as `NEW_MAPBOX_DOWNLOAD_SK`
- A **public token** (for map display, public) — save as `NEW_MAPBOX_PUBLIC_PK`

**Step 2: Remove the secret key from app.json**

In `frontend-mobile/app.json`, replace lines 50–54:
```json
["@rnmapbox/maps", {
  "RNMapboxMapsImpl": "mapbox",
  "RNMapboxMapsDownloadToken": "sk.eyJ1IjoibW9oMTMiLCJhIjoiY21tcXVlc3RuMTR5ZjJyczJmcHB3NW8xaiJ9.3KHT7u5uJAKbgA8HcyXqNg"
}]
```
with:
```json
["@rnmapbox/maps", {
  "RNMapboxMapsImpl": "mapbox",
  "RNMapboxMapsDownloadToken": "$MAPBOX_DOWNLOADS_TOKEN"
}]
```

**Step 3: Remove the secret keys from eas.json**

In `frontend-mobile/eas.json`, replace the `env` block in `development`:
```json
"env": {
  "MAPBOX_DOWNLOADS_TOKEN": "sk.eyJ…",
  "RNMAPBOX_MAPS_DOWNLOAD_TOKEN": "sk.eyJ…"
}
```
with:
```json
"env": {}
```

Then add the secrets via EAS CLI (run once on the developer machine):
```bash
cd frontend-mobile
npx eas secret:create --scope project --name MAPBOX_DOWNLOADS_TOKEN --value "NEW_MAPBOX_DOWNLOAD_SK"
npx eas secret:create --scope project --name RNMAPBOX_MAPS_DOWNLOAD_TOKEN --value "NEW_MAPBOX_DOWNLOAD_SK"
```

**Step 4: Update the public token in .env (not committed)**

In `frontend-mobile/.env`:
```
EXPO_PUBLIC_MAPBOX_TOKEN=pk.NEW_PUBLIC_TOKEN_HERE
```

**Step 5: Verify build still works**
```bash
cd frontend-mobile
npx expo start --clear
```
Expected: app launches, map renders.

**Step 6: Commit**
```bash
git add frontend-mobile/app.json frontend-mobile/eas.json
git commit -m "security: remove hardcoded Mapbox secret keys from tracked files"
```

---

### Task 2: Fix hardcoded OTP bypass in backend

**Severity:** CRITICAL
**Files:**
- Modify: `backend/src/controllers/auth.controller.js` lines 196–254

The OTP is hardcoded to `'000000'` and there is an explicit bypass for any code starting with `'000'` checked only against `NODE_ENV !== 'production'`. This must be removed entirely.

**Step 1: Fix sendOtp — generate a real OTP**

In `backend/src/controllers/auth.controller.js`, replace line 197:
```js
// BEFORE
const otpCode = '000000'; // crypto.randomInt(0, 1000000).toString().padStart(6, '0');
```
with:
```js
// AFTER
const otpCode = crypto.randomInt(0, 1000000).toString().padStart(6, '0');
```

Also replace line 214 (OTP console leak — also fixed in Task 5):
```js
// BEFORE
console.log(`[SMS SIMULATION] To: ${phone} | Code: ${otpCode}`);
```
with:
```js
// Nothing — Twilio handles delivery; add logger.debug only if NODE_ENV==='development'
if (process.env.NODE_ENV === 'development') {
    logger.debug(`[DEV] OTP for ${phone}: ${otpCode}`);
}
```

**Step 2: Remove the OTP bypass block entirely**

In `verifyOtp`, find and delete the entire block from line 240 to ~line 256:
```js
// REMOVE THIS ENTIRE BLOCK:
// Any code starting with 000 or matches 0000000
if (process.env.NODE_ENV !== 'production' && (code === '000000' || code.startsWith('000'))) {
    // ... bypass logic
}
```

After removal, the function should proceed directly to the hash lookup.

**Step 3: Also remove the debug console.log calls in verifyOtp**

Remove lines 229–230, 242, 260, 262–266, 275, 280:
```js
// REMOVE all of these:
console.log(`\n[DEBUG] --- MANUALLY TRIGGERING VERIFY ---`);
console.log(`[DEBUG] Received phone: ...`);
console.log(`[DEBUG] BYPASS SUCCESS for phone: ${phone}`);
console.log(`[DEBUG] Computed hash ...`);
console.log(`[DEBUG] Found ${allForPhone.length} entries ...`);
console.log(`[DEBUG] First entry hash: ...`);
console.log(`[DEBUG] Mismatch or not found ...`);
console.log(`[DEBUG] OTP expired ...`);
```

**Step 4: Test manually**
```bash
cd backend
# Start server
node src/server.js
# In another terminal:
curl -X POST http://localhost:8080/api/auth/send-otp \
  -H "Content-Type: application/json" \
  -d '{"phone": "0551234567"}'
# Expected: {"success": true, "message": "OTP sent successfully"}
# Verify NO OTP code appears in server stdout
```

**Step 5: Commit**
```bash
git add backend/src/controllers/auth.controller.js
git commit -m "security: remove hardcoded OTP bypass and debug console leaks"
```

---

### Task 3: Fix missing admin role check on KYC verification routes

**Severity:** CRITICAL
**Files:**
- Modify: `backend/src/routes/verification.routes.js` lines 35–37

Any authenticated user (passenger, driver) can currently call `POST /api/verification/admin/:id/approve` to approve their own KYC.

**Step 1: Import checkRole**

At the top of `backend/src/routes/verification.routes.js`, line 2:
```js
// BEFORE
const { authenticate } = require('../middlewares/auth.middleware');
```
```js
// AFTER
const { authenticate, checkRole } = require('../middlewares/auth.middleware');
```

**Step 2: Add checkRole to all three admin routes**

Replace lines 35–37:
```js
// BEFORE
router.get('/admin/queue', authenticate, controller.adminGetQueue);
router.post('/admin/:id/approve', authenticate, controller.adminApprove);
router.post('/admin/:id/reject', authenticate, controller.adminReject);
```
```js
// AFTER
const adminOnly = [authenticate, checkRole(['admin'])];
router.get('/admin/queue', ...adminOnly, controller.adminGetQueue);
router.post('/admin/:id/approve', ...adminOnly, controller.adminApprove);
router.post('/admin/:id/reject', ...adminOnly, controller.adminReject);
```

**Step 3: Test the fix**
```bash
# Get a non-admin JWT token (passenger), then:
curl -X POST http://localhost:8080/api/verification/admin/some-id/approve \
  -H "Authorization: Bearer PASSENGER_TOKEN"
# Expected: 403 {"success": false, "message": "Forbidden"}

# With an admin token:
curl -X POST http://localhost:8080/api/verification/admin/some-id/approve \
  -H "Authorization: Bearer ADMIN_TOKEN"
# Expected: 200 or 404 (not found), NOT 403
```

**Step 4: Commit**
```bash
git add backend/src/routes/verification.routes.js
git commit -m "security: enforce admin role on KYC approve/reject/queue routes"
```

---

## PHASE 2 — HIGH

---

### Task 4: Fix XSS via innerHTML in MapSearch

**Severity:** HIGH (OWASP A03)
**Files:**
- Modify: `frontend-web/src/pages/MapSearch.tsx` lines 432–459

`trip.price_per_seat` from the API is interpolated directly into `el.innerHTML`. A malicious driver could set `price_per_seat` to an HTML string containing `<script>` or `<img onerror=...>`.

**Step 1: Replace innerHTML interpolation with DOM API**

Find the `el.innerHTML = \`` block (lines 432–459) and replace it entirely:

```tsx
// BEFORE (vulnerable):
el.innerHTML = `
  <div style="background:${bgColor}; color:${fgColor}; ...">
    ${trip.price_per_seat} DA
    <div style="..."></div>
  </div>
`;

// AFTER (safe DOM construction):
const wrapper = document.createElement('div');
wrapper.style.cssText = [
  `background:${bgColor}`,
  `color:${fgColor}`,
  `border:1px solid ${borderColor}`,
  'border-radius:12px',
  'padding:6px 10px',
  'font-size:12px',
  'font-weight:800',
  "font-family: 'Inter', sans-serif",
  'box-shadow:0 4px 12px rgba(0,0,0,0.25)',
  'white-space:nowrap',
  'position:relative',
  `transform:${isSelected ? 'scale(1.1)' : 'scale(1)'}`,
  'transition:all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1)',
].join(';');

// Safe text — no HTML injection possible
wrapper.textContent = `${Number(trip.price_per_seat)} DA`;

const caret = document.createElement('div');
caret.style.cssText = [
  'position:absolute', 'bottom:-4px', 'left:50%',
  'transform:translateX(-50%) rotate(45deg)',
  'width:8px', 'height:8px',
  `background:${bgColor}`,
  `border-right:1px solid ${borderColor}`,
  `border-bottom:1px solid ${borderColor}`,
  'z-index:-1',
].join(';');

wrapper.appendChild(caret);
el.appendChild(wrapper);
```

**Step 2: Verify visually**
```bash
cd frontend-web
npm run dev
# Open http://localhost:3000/trips/search/map
# Verify map markers still show prices
```

**Step 3: Commit**
```bash
git add frontend-web/src/pages/MapSearch.tsx
git commit -m "security: replace innerHTML with safe DOM API to prevent XSS on map markers"
```

---

### Task 5: Protect /uploads with authentication for sensitive folders

**Severity:** HIGH
**Files:**
- Modify: `backend/src/server.js` lines 180–183

KYC documents, CNI scans, and liveness videos are currently publicly accessible to anyone who guesses the URL. Non-sensitive uploads (avatars, chat media) can remain public.

**Step 1: Split static serving by sensitivity**

Replace the single `app.use('/uploads', ...)` block (lines 180–183) with:

```js
// Public uploads (avatars, chat media, vehicle photos) — no auth needed
app.use('/uploads/avatars',   express.static(path.join(__dirname, '../uploads/avatars')));
app.use('/uploads/chats',     express.static(path.join(__dirname, '../uploads/chats')));
app.use('/uploads/audio',     express.static(path.join(__dirname, '../uploads/audio')));
app.use('/uploads/vehicles',  express.static(path.join(__dirname, '../uploads/vehicles')));

// Sensitive uploads (KYC, verifications) — require authentication
const { authenticate } = require('./middlewares/auth.middleware');
app.use('/uploads/verifications',
    (req, res, next) => { res.setHeader('Cross-Origin-Resource-Policy', 'same-origin'); next(); },
    authenticate,
    express.static(path.join(__dirname, '../uploads/verifications'))
);
```

Note: `authenticate` is already required at the top of `server.js` — no new import needed.

**Step 2: Test access control**
```bash
# Without token — should return 401
curl http://localhost:8080/uploads/verifications/some-file.jpg
# Expected: 401 Unauthorized

# With valid token — should return the file
curl http://localhost:8080/uploads/verifications/some-file.jpg \
  -H "Authorization: Bearer VALID_TOKEN"
# Expected: 200 with file content

# Avatar — still public
curl http://localhost:8080/uploads/avatars/some-avatar.jpg
# Expected: 200
```

**Step 3: Commit**
```bash
git add backend/src/server.js
git commit -m "security: restrict /uploads/verifications to authenticated users only"
```

---

### Task 6: Fix Helmet frame-ancestors and rate-limiter bypass

**Severity:** HIGH
**Files:**
- Modify: `backend/src/server.js` lines 133, 175

**Step 1: Fix frame-ancestors**

In `server.js`, replace line 133:
```js
// BEFORE
"frame-ancestors": ["'self'", "*"],
```
```js
// AFTER
"frame-ancestors": ["'self'"],
```

**Step 2: Fix rate limiter — remove the booking/chat skip**

Replace lines 171–177:
```js
// BEFORE
const limiter = rateLimit({
    ...
    skip: (req) => req.originalUrl.includes('/api/chats') || req.originalUrl.includes('/api/bookings'),
});
app.use('/api/', limiter);
```
```js
// AFTER — general limiter (no skips)
const limiter = rateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many requests, please try again later.' },
});
app.use('/api/', limiter);

// Stricter limiter for write-heavy endpoints
const writeLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many requests, please slow down.' },
});
app.use('/api/bookings', writeLimiter);
app.use('/api/chats', writeLimiter);
```

**Step 3: Test**
```bash
# Verify chat endpoint now gets rate-limited after 30 requests/min
# Verify frame-ancestors header is correct:
curl -I http://localhost:8080/api/auth/me | grep -i "content-security-policy"
# Expected: frame-ancestors 'self'  (not *)
```

**Step 4: Commit**
```bash
git add backend/src/server.js
git commit -m "security: fix frame-ancestors wildcard and add rate limiting to bookings/chats"
```

---

### Task 7: Move JWT tokens from localStorage to sessionStorage in web

**Severity:** HIGH (OWASP A07)
**Files:**
- Modify: `frontend-web/src/store/authStore.ts` lines 72–80

The web authStore uses Zustand `persist` with default `localStorage` — this makes tokens XSS-accessible. Switching to `sessionStorage` keeps tokens in-memory-like storage that is not accessible to injected scripts.

**Step 1: Add sessionStorage as the persist storage**

In `frontend-web/src/store/authStore.ts`, add the import at the top:
```ts
// BEFORE (line 2)
import { persist } from 'zustand/middleware'
```
```ts
// AFTER
import { persist, createJSONStorage } from 'zustand/middleware'
```

Then update the persist config (lines 72–80):
```ts
// BEFORE
{
  name: 'auth-storage',
  partialize: (state) => ({
    user: state.user,
    isAuthenticated: state.isAuthenticated,
    accessToken: state.accessToken,
    refreshToken: state.refreshToken,
  }),
}
```
```ts
// AFTER — tokens in sessionStorage; non-sensitive user data in localStorage
{
  name: 'auth-storage',
  storage: createJSONStorage(() => sessionStorage),
  partialize: (state) => ({
    user: state.user,
    isAuthenticated: state.isAuthenticated,
    accessToken: state.accessToken,
    refreshToken: state.refreshToken,
  }),
}
```

Note: `sessionStorage` clears on tab close — users will need to log in again after closing the browser. This is the correct trade-off for security. If UX requires persistence, the refresh token alone can be stored in a shorter-lived localStorage key with an explicit expiry check.

**Step 2: Verify**
```bash
cd frontend-web
npm run dev
# Log in, open DevTools → Application → Storage
# Verify: sessionStorage has 'auth-storage' with tokens
# Verify: localStorage does NOT have 'auth-storage' with tokens
```

**Step 3: Commit**
```bash
git add frontend-web/src/store/authStore.ts
git commit -m "security: persist JWT tokens in sessionStorage instead of localStorage"
```

---

### Task 8: Disable production sourcemaps in Vite

**Severity:** HIGH
**Files:**
- Modify: `frontend-web/vite.config.ts` line 49

`sourcemap: true` in the production build outputs `.map` files alongside the bundle, exposing the full unminified source code to anyone with browser DevTools.

**Step 1: Disable sourcemap for production**

In `frontend-web/vite.config.ts`, replace line 49:
```ts
// BEFORE
build: {
  outDir: 'dist',
  sourcemap: true,
},
```
```ts
// AFTER
build: {
  outDir: 'dist',
  // 'hidden' generates maps but does NOT reference them in the bundle.
  // Use 'hidden' only if you have a Sentry project set up to upload them.
  // Otherwise use false.
  sourcemap: false,
},
```

**Step 2: Rebuild and verify**
```bash
cd frontend-web
npm run build
ls dist/assets/*.map 2>/dev/null && echo "FAIL: map files present" || echo "OK: no map files"
```
Expected output: `OK: no map files`

**Step 3: Commit**
```bash
git add frontend-web/vite.config.ts
git commit -m "security: disable production sourcemaps to prevent source code exposure"
```

---

## PHASE 3 — MEDIUM

---

### Task 9: Fix verification middleware — use injected db instead of own Knex instance

**Severity:** MEDIUM
**Files:**
- Modify: `backend/src/middlewares/verification.middleware.js`
- Modify: `backend/src/server.js` (pass db to middleware)

The middleware creates its own connection pool on every import, bypassing the shared pool and DI pattern.

**Step 1: Refactor middleware to accept db as a parameter**

Replace the full content of `backend/src/middlewares/verification.middleware.js`:
```js
// BEFORE
const knex = require('knex')(require('../config/database'));
const ResponseUtil = require('../utils/response.util');

const requireVerified = async (req, res, next) => {
    try {
        const user = await knex('users').where({ id: req.user.userId }).first('identity_status');
        ...
    }
};
module.exports = requireVerified;
```
```js
// AFTER
const ResponseUtil = require('../utils/response.util');

/**
 * Factory that returns the requireVerified middleware bound to the given db instance.
 * Usage: const requireVerified = createRequireVerified(db)
 */
const createRequireVerified = (db) => async (req, res, next) => {
    try {
        const user = await db('users').where({ id: req.user.userId }).first('identity_status');

        if (!user || user.identity_status !== 'verified') {
            return res.status(403).json({
                success: false,
                code: 'IDENTITY_NOT_VERIFIED',
                message: 'Identity verification required to perform this action.',
                identityStatus: user ? user.identity_status : 'unverified',
            });
        }
        next();
    } catch (error) {
        console.error('requireVerified error:', error);
        return ResponseUtil.error(res, 'Verification check failed', 500);
    }
};

module.exports = createRequireVerified;
```

**Step 2: Update all usages in routes**

Find every file that imports `requireVerified`:
```bash
grep -rn "require.*verification.middleware\|requireVerified" backend/src/routes/
```

For each route file that uses `requireVerified`, update the module export call. For example in `backend/src/routes/trips.routes.js`:
```js
// BEFORE
const requireVerified = require('../middlewares/verification.middleware');
```
```js
// AFTER — db is passed from server.js via the route factory
module.exports = (controller, db) => {
    const requireVerified = require('../middlewares/verification.middleware')(db);
    ...
};
```

**Step 3: Update server.js to pass db to route factories**

In `backend/src/server.js`, find where routes are mounted:
```js
// BEFORE
app.use(`${apiPrefix}/trips`, tripsRoutes(tripsController));
```
```js
// AFTER
app.use(`${apiPrefix}/trips`, tripsRoutes(tripsController, db));
```
Repeat for all routes that use `requireVerified`.

**Step 4: Test**
```bash
# Start server, attempt a protected action as unverified user
curl -X POST http://localhost:8080/api/trips \
  -H "Authorization: Bearer UNVERIFIED_USER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"fromWilayaId": 1, "toWilayaId": 2, ...}'
# Expected: 403 IDENTITY_NOT_VERIFIED
```

**Step 5: Commit**
```bash
git add backend/src/middlewares/verification.middleware.js backend/src/routes/ backend/src/server.js
git commit -m "refactor: verification middleware uses injected db instead of own connection pool"
```

---

### Task 10: Fix SSL rejectUnauthorized in production database config

**Severity:** MEDIUM
**Files:**
- Modify: `backend/src/config/database.js` line 43

**Step 1: Add an env var to control certificate verification**

In `backend/src/config/database.js`, replace the production SSL block:
```js
// BEFORE
ssl: { rejectUnauthorized: false }
```
```js
// AFTER
ssl: process.env.DB_SSL_REJECT_UNAUTHORIZED === 'false'
  ? { rejectUnauthorized: false }   // explicit opt-out for managed DBs with self-signed certs
  : { rejectUnauthorized: true }     // default: verify certificates
```

**Step 2: Update .env.example**

In `backend/.env.example`, add:
```
# Set to 'false' only for managed cloud DBs that use self-signed certs (e.g. Railway, Render)
DB_SSL_REJECT_UNAUTHORIZED=true
```

**Step 3: Commit**
```bash
git add backend/src/config/database.js backend/.env.example
git commit -m "security: make SSL certificate verification configurable; default to strict"
```

---

### Task 11: Make token blacklist fail-closed on Redis failure

**Severity:** MEDIUM
**Files:**
- Modify: `backend/src/utils/token-blacklist.js`

Currently, if Redis is unavailable the blacklist silently falls back to an in-memory `Set`. In a multi-instance deploy, a logged-out token would be valid on any instance that didn't see the blacklist entry.

**Step 1: Change strategy to fail-closed in production**

In `backend/src/utils/token-blacklist.js`, update the `has()` method and the fallback initialization:

```js
// Find the constructor's Redis error/retry handler (around line 39-40):
// BEFORE
console.error('[TokenBlacklist] Redis retry limit reached — falling back to memory');
this.redis = null;
```
```js
// AFTER
if (process.env.NODE_ENV === 'production') {
    console.error('[TokenBlacklist] Redis unavailable in production — token validation will FAIL CLOSED');
    // In production: if we can't check the blacklist, treat ALL tokens as blacklisted
    // This forces a re-login but prevents token reuse after logout
    this._failClosed = true;
} else {
    console.warn('[TokenBlacklist] Redis unavailable — using in-memory fallback (dev only)');
    this.redis = null;
}
```

Then update the `has()` method:
```js
async has(token) {
    // Fail-closed in production if Redis is down
    if (this._failClosed) return true;

    if (this.redis) {
        try {
            const result = await this.redis.exists(`blacklist:${token}`);
            return result === 1;
        } catch {
            if (process.env.NODE_ENV === 'production') return true; // fail closed
        }
    }
    return this.fallbackSet.has(token);
}
```

**Step 2: Commit**
```bash
git add backend/src/utils/token-blacklist.js
git commit -m "security: token blacklist fails closed in production when Redis is unavailable"
```

---

### Task 12: Consolidate the User type across all three codebases

**Severity:** MEDIUM
**Files:**
- Modify: `frontend-mobile/src/types/index.ts`
- Modify: `frontend-mobile/src/store/authStore.ts`
- Modify: `frontend-web/src/types/index.ts`
- Modify: `frontend-web/src/store/authStore.ts`

The `User` interface exists in 4 places with different fields. The `verificationStatus` enum has 3 different value sets.

**Step 1: Define the canonical User type in each frontend's types/index.ts**

In `frontend-mobile/src/types/index.ts`, replace the minimal `User`:
```ts
// AFTER — matches backend sanitize() output + identityStatus
export interface User {
  id: string
  email: string
  firstName: string
  lastName: string
  fullName: string
  phone: string
  avatarUrl?: string
  role: 'passenger' | 'driver' | 'admin'
  isVerified: boolean
  identityStatus: 'unverified' | 'pending' | 'verified' | 'rejected'
  identityRejectionReason?: string | null
  verificationStatus?: string
  vehicleId?: string
  walletBalance?: number
}
```

In `frontend-web/src/types/index.ts`, replace the minimal `User` with the same definition.

**Step 2: Remove duplicate User definition from both authStores**

In `frontend-mobile/src/store/authStore.ts`:
```ts
// BEFORE — remove the local User interface definition
export interface User { ... }
```
```ts
// AFTER — import from the canonical location
import type { User } from '../types'
export type { User } // re-export for backwards compat
```

Do the same in `frontend-web/src/store/authStore.ts`:
```ts
import type { User } from '../types'
export type { User }
```

**Step 3: Fix the verificationStatus enum**

The canonical values from the backend are: `'unverified' | 'pending' | 'verified' | 'rejected'`.

Update `frontend-web/src/store/authStore.ts` — the old field `verificationStatus?: 'not_started' | ...` should be removed; `identityStatus` carries this value.

**Step 4: Verify TypeScript compiles cleanly**
```bash
cd frontend-mobile && npx tsc --noEmit 2>&1 | head -30
cd ../frontend-web && npx tsc --noEmit 2>&1 | head -30
```
Expected: no errors related to User type.

**Step 5: Commit**
```bash
git add frontend-mobile/src/types/index.ts frontend-mobile/src/store/authStore.ts \
        frontend-web/src/types/index.ts frontend-web/src/store/authStore.ts
git commit -m "refactor: consolidate User type — single definition per frontend, consistent enums"
```

---

### Task 13: Fix AdminSettings — wire save button to backend

**Severity:** MEDIUM
**Files:**
- Modify: `frontend-web/src/pages/admin/AdminSettings.tsx`
- Modify: `frontend-web/src/services/api.ts`
- Modify: `backend/src/routes/admin.routes.js`
- Modify: `backend/src/controllers/admin.controller.js`

The admin settings page shows security toggles (rate limiting, 2FA, mandatory verification) but `handleSave()` only shows a toast — it never calls the backend.

**Step 1: Add a backend endpoint for admin settings**

In `backend/src/routes/admin.routes.js`, add:
```js
router.get('/settings', controller.getSettings);
router.patch('/settings', controller.updateSettings);
```

In `backend/src/controllers/admin.controller.js`, add:
```js
getSettings = async (req, res) => {
    try {
        // For now: return from a settings table or a JSON config
        // Minimal implementation: store in a 'platform_settings' table or Redis
        const settings = await this.db('platform_settings').first() || {};
        ResponseUtil.success(res, settings, 'Settings retrieved');
    } catch (error) {
        ResponseUtil.error(res, error.message);
    }
};

updateSettings = async (req, res) => {
    try {
        const allowed = ['platformName', 'language', 'commission', 'minPrice', 'maxPrice',
                         'mandatoryVerification', 'rateLimiting', 'admin2fa',
                         'welcomeEmail', 'bookingNotifications'];
        const data = {};
        allowed.forEach(k => { if (req.body[k] !== undefined) data[k] = req.body[k]; });

        await this.db('platform_settings').delete();
        await this.db('platform_settings').insert({ ...data, updated_at: new Date() });
        ResponseUtil.success(res, data, 'Settings saved');
    } catch (error) {
        ResponseUtil.error(res, error.message);
    }
};
```

**Step 2: Create the platform_settings migration**
```bash
cd backend
npx knex migrate:make create_platform_settings
```
In the generated file:
```js
exports.up = (knex) => knex.schema.createTable('platform_settings', (t) => {
    t.increments('id');
    t.string('platformName').defaultTo('RohWinBghit');
    t.string('language').defaultTo('fr');
    t.integer('commission').defaultTo(10);
    t.integer('minPrice').defaultTo(200);
    t.integer('maxPrice').defaultTo(15000);
    t.boolean('mandatoryVerification').defaultTo(true);
    t.boolean('rateLimiting').defaultTo(true);
    t.boolean('admin2fa').defaultTo(false);
    t.boolean('welcomeEmail').defaultTo(true);
    t.boolean('bookingNotifications').defaultTo(true);
    t.timestamp('updated_at').defaultTo(knex.fn.now());
});
exports.down = (knex) => knex.schema.dropTable('platform_settings');
```

**Step 3: Add to web api.ts**

In `frontend-web/src/services/api.ts`, inside `adminApi`:
```ts
getSettings: () => api.get('/admin/settings'),
updateSettings: (data: Record<string, unknown>) => api.patch('/admin/settings', data),
```

**Step 4: Wire AdminSettings.tsx**

Replace `handleSave`:
```tsx
const handleSave = async () => {
    try {
        await adminApi.updateSettings({
            platformName, language, commission, minPrice, maxPrice, ...toggles
        });
        toast.success('Paramètres enregistrés ✓');
    } catch {
        toast.error('Erreur lors de la sauvegarde');
    }
};
```
Add a `useEffect` to load settings on mount:
```tsx
useEffect(() => {
    adminApi.getSettings().then(res => {
        const s = res.data?.data;
        if (!s) return;
        if (s.platformName) setPlatformName(s.platformName);
        if (s.language) setLanguage(s.language);
        if (s.commission !== undefined) setCommission(s.commission);
        if (s.minPrice !== undefined) setMinPrice(s.minPrice);
        if (s.maxPrice !== undefined) setMaxPrice(s.maxPrice);
        if (s.mandatoryVerification !== undefined ||
            s.rateLimiting !== undefined) {
            setToggles(prev => ({ ...prev, ...s }));
        }
    }).catch(() => {});
}, []);
```

**Step 5: Run migration and test**
```bash
cd backend && npx knex migrate:latest
# Test save:
curl -X PATCH http://localhost:8080/api/admin/settings \
  -H "Authorization: Bearer ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"platformName": "RohWinBghit", "commission": 12}'
# Expected: 200
```

**Step 6: Commit**
```bash
git add backend/src/controllers/admin.controller.js backend/src/routes/admin.routes.js \
        backend/migrations/ frontend-web/src/services/api.ts \
        frontend-web/src/pages/admin/AdminSettings.tsx
git commit -m "feat: wire AdminSettings to backend — settings are now persisted"
```

---

### Task 14: Fix hardcoded fallback port and add /wilayas/popular route

**Severity:** MEDIUM
**Files:**
- Modify: `frontend-web/src/services/api.ts` line 19
- Modify: `frontend-web/src/utils/media.ts` line 7
- Modify: `backend/src/routes/wilayas.routes.js`
- Modify: `backend/src/controllers/wilayas.controller.js`

**Step 1: Fix hardcoded port 5001 fallbacks**

In `frontend-web/src/services/api.ts`, line 19:
```ts
// BEFORE
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001/api'
```
```ts
// AFTER
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api'
```

In `frontend-web/src/utils/media.ts`, line 7:
```ts
// BEFORE
const API_BASE = (import.meta.env.VITE_API_URL as string)?.replace('/api', '') || 'http://localhost:5001';
```
```ts
// AFTER
const API_BASE = (import.meta.env.VITE_API_URL as string)?.replace('/api', '') || 'http://localhost:8080';
```

**Step 2: Add /wilayas/popular to backend**

In `backend/src/routes/wilayas.routes.js`, add before the `/:code` route:
```js
router.get('/popular', controller.getPopular);
```

In `backend/src/controllers/wilayas.controller.js`, add:
```js
getPopular = async (req, res) => {
    try {
        // Return the most-used wilayas (Alger=16, Oran=31, Constantine=25, etc.)
        const POPULAR_CODES = [16, 31, 25, 9, 23, 15, 19, 34];
        const wilayas = await this.db('wilayas')
            .whereIn('code', POPULAR_CODES)
            .orderByRaw(`ARRAY_POSITION(ARRAY[${POPULAR_CODES.join(',')}], code)`);
        ResponseUtil.success(res, wilayas, 'Popular wilayas retrieved');
    } catch (error) {
        ResponseUtil.error(res, error.message);
    }
};
```

**Step 3: Commit**
```bash
git add frontend-web/src/services/api.ts frontend-web/src/utils/media.ts \
        backend/src/routes/wilayas.routes.js backend/src/controllers/wilayas.controller.js
git commit -m "fix: correct fallback API port to 8080 and add /wilayas/popular route"
```

---

### Task 15: Fix admin navigation on mobile

**Severity:** MEDIUM
**Files:**
- Modify: `frontend-mobile/src/navigation/AppNavigator.tsx`

Admin users on mobile fall through to `PassengerStack` with no admin-specific navigation.

**Step 1: Add admin guard in AppNavigator**

In `frontend-mobile/src/navigation/AppNavigator.tsx`:
```tsx
// BEFORE
const AppNavigator = () => {
    const { isAuthenticated, user } = useAuthStore();
    useSocket();

    if (!isAuthenticated) return <AuthStack />;
    if (user?.role === 'driver') return <DriverStack />;
    return <PassengerStack />;
};
```
```tsx
// AFTER
const AppNavigator = () => {
    const { isAuthenticated, user } = useAuthStore();
    useSocket();

    if (!isAuthenticated) return <AuthStack />;
    if (user?.role === 'admin') return <PassengerStack />; // admin uses passenger UI on mobile
    if (user?.role === 'driver') return <DriverStack />;
    return <PassengerStack />;
};
```

Note: The mobile app has no admin-specific screens. The explicit guard prevents silent fall-through and documents the intent. If an admin mobile experience is planned, this is the right place to add it.

**Step 2: Commit**
```bash
git add frontend-mobile/src/navigation/AppNavigator.tsx
git commit -m "fix: explicit admin role handling in mobile AppNavigator"
```

---

## PHASE 4 — LOW (cleanup)

---

### Task 16: Remove dead and deprecated dependencies

**Severity:** LOW
**Files:**
- Modify: `backend/package.json`
- Modify: `frontend-web/package.json`

**Step 1: Remove unused backend dependencies**
```bash
cd backend
npm uninstall joi
# Verify face-api.js/tensorflow/canvas are truly unused:
grep -r "require.*face-api\|require.*@tensorflow\|require.*canvas" src/
# If no results:
npm uninstall face-api.js @tensorflow/tfjs-node canvas
```

**Step 2: Flag paypal-rest-sdk for migration**
```bash
# Do not remove yet — PayPal strategy still references it
# Add a comment in paypal.strategy.js:
# TODO: migrate to @paypal/paypal-server-sdk (current SDK deprecated)
```

**Step 3: Remove unused web dependencies**
```bash
cd frontend-web
npm uninstall zustand-persist
# Verify Stripe is unused:
grep -r "loadStripe\|@stripe/react-stripe-js" src/
# If no results:
npm uninstall @stripe/react-stripe-js @stripe/stripe-js
```

**Step 4: Commit**
```bash
git add backend/package.json backend/package-lock.json \
        frontend-web/package.json frontend-web/package-lock.json
git commit -m "chore: remove dead dependencies (joi, zustand-persist, unused Stripe)"
```

---

### Task 17: Fix FareService duplication

**Severity:** LOW (drift risk)
**Files:**
- Modify: `frontend-mobile/src/services/fare.service.ts` (keep as display-only helper)
- Note: `backend/src/services/fare.service.js` remains the authoritative source

The mobile `FareService` is used for displaying fare suggestions in the publish-trip form. Since the backend validates price server-side, the client-side calculation is for UX only — no security risk, but logic drift is a maintenance risk.

**Step 1: Add a comment marking the mobile copy as display-only**

At the top of `frontend-mobile/src/services/fare.service.ts`:
```ts
/**
 * CLIENT-SIDE DISPLAY HELPER — for trip publishing UI suggestions only.
 * The authoritative fare calculation lives in backend/src/services/fare.service.js.
 * Keep these two files in sync when modifying fare logic.
 * TODO: expose /api/fare/estimate endpoint and remove this file.
 */
```

**Step 2: Commit**
```bash
git add frontend-mobile/src/services/fare.service.ts
git commit -m "docs: mark mobile FareService as display-only; note sync requirement with backend"
```

---

## Summary Table

| Task | Severity | Part | Status |
|------|----------|------|--------|
| 1. Revoke & remove Mapbox secret keys | CRITICAL | Mobile | — |
| 2. Fix hardcoded OTP bypass | CRITICAL | Backend | — |
| 3. Add admin role check to KYC routes | CRITICAL | Backend | — |
| 4. Fix XSS innerHTML in MapSearch | HIGH | Web | — |
| 5. Protect /uploads/verifications | HIGH | Backend | — |
| 6. Fix frame-ancestors + rate limiter | HIGH | Backend | — |
| 7. Tokens to sessionStorage in web | HIGH | Web | — |
| 8. Disable production sourcemaps | HIGH | Web | — |
| 9. Verification middleware uses injected db | MEDIUM | Backend | — |
| 10. SSL rejectUnauthorized configurable | MEDIUM | Backend | — |
| 11. Token blacklist fail-closed | MEDIUM | Backend | — |
| 12. Consolidate User type | MEDIUM | Cross | — |
| 13. Wire AdminSettings to backend | MEDIUM | Web+Backend | — |
| 14. Fix port fallback + /wilayas/popular | MEDIUM | Web+Backend | — |
| 15. Fix admin nav on mobile | MEDIUM | Mobile | — |
| 16. Remove dead dependencies | LOW | Backend+Web | — |
| 17. Document FareService duplication | LOW | Mobile | — |
