<div align="center">

<img src="docs/screenshots/app-icon.png" alt="RohWinBghit logo" width="104" />

# RohWinBghit — روح وين بغيت

Carpooling, on-demand rides, and bus and train tickets across the 69 wilayas of Algeria.

[![CI](https://img.shields.io/badge/CI-GitHub_Actions-2088FF?logo=githubactions&logoColor=white)](.github/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/Node.js-24-339933?logo=nodedotjs&logoColor=white)](backend/package.json)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](frontend-web/package.json)
[![Expo](https://img.shields.io/badge/Expo-SDK_54-000020?logo=expo&logoColor=white)](frontend-mobile/package.json)
[![Python](https://img.shields.io/badge/Python-3.10-3776AB?logo=python&logoColor=white)](backend/ai-service/requirements.txt)

[Features](#features) · [Screenshots](#screenshots) · [Architecture](#architecture) · [Getting started](#getting-started) · [API](#api) · [Tests](#tests) · [Security](#security)

</div>

## Features

The name means "go where you want" in Algerian Darija. The project has a web app, a mobile app for iOS and Android, a Node.js API and a Python identity verification service.

**Passengers**

- Search intercity trips by list or map, book seats, and chat with the driver.
- Request a ride in town and follow the driver live.
- Search SNTF train and SOGRAL bus schedules and pay for a ticket from the wallet.
- Pay in cash, from the wallet, or by CIB or Edahabia card on Chargily's hosted page.
- Board with a QR code or a face check, and share a tracking link with family.

**Drivers**

- Publish trips with stops along the way, and accept or refuse bookings.
- Go online to receive nearby ride requests.
- Follow earnings and request withdrawals.

**Administrators**

- Review identity checks, vehicles and driver documents.
- Manage users, trips, bookings, transport schedules and settings.

### Current limits

- **No SMS provider is connected.** In development, the login code is printed in the server console. In production, the code is generated but not sent, so phone login needs a provider first.
- On-demand rides need a Mapbox token to compute distance and fare.
- Train and bus schedules are read from the SNTF and SOGRAL websites every two hours. A change to those sites can break the scraper.

## Screenshots

### Web

<div align="center">
  <img src="docs/screenshots/web-home.png" alt="Home page with the trip search form" width="100%" />
  <p><sub>Home page</sub></p>
</div>

<table>
  <tr>
    <td align="center" width="50%"><img src="docs/screenshots/web-map-search.png" alt="Trip search on a map" width="100%" /><br/><sub>Search on the map</sub></td>
    <td align="center" width="50%"><img src="docs/screenshots/web-trip-results.png" alt="List of trips found" width="100%" /><br/><sub>Trip results</sub></td>
  </tr>
  <tr>
    <td align="center" width="50%"><img src="docs/screenshots/web-transport.png" alt="Train and bus schedules" width="100%" /><br/><sub>Trains and buses</sub></td>
    <td align="center" width="50%"><img src="docs/screenshots/web-auth.png" alt="Login page" width="100%" /><br/><sub>Login</sub></td>
  </tr>
  <tr>
    <td align="center" width="50%"><img src="docs/screenshots/web-passenger-wallet.png" alt="Passenger wallet and transactions" width="100%" /><br/><sub>Wallet</sub></td>
    <td align="center" width="50%"><img src="docs/screenshots/web-passenger-bookings.png" alt="Passenger bookings" width="100%" /><br/><sub>Bookings</sub></td>
  </tr>
  <tr>
    <td align="center" width="50%"><img src="docs/screenshots/web-driver-dashboard.png" alt="Driver dashboard" width="100%" /><br/><sub>Driver dashboard</sub></td>
    <td align="center" width="50%"><img src="docs/screenshots/web-admin-dashboard.png" alt="Admin dashboard" width="100%" /><br/><sub>Admin dashboard</sub></td>
  </tr>
  <tr>
    <td align="center" width="50%"><img src="docs/screenshots/web-admin-kyc.png" alt="Admin KYC review with previously verified notice" width="100%" /><br/><sub>Admin KYC review</sub></td>
    <td align="center" width="50%"><img src="docs/screenshots/web-passenger-profile.png" alt="Verified passenger profile with locked identity fields" width="100%" /><br/><sub>Verified profile (locked identity fields)</sub></td>
  </tr>
</table>

<details>
<summary>Admin user management</summary>
<br/>
<img src="docs/screenshots/web-admin-users.png" alt="Admin user list" width="100%" />
</details>

### Mobile

<table>
  <tr>
    <td align="center" width="50%"><img src="docs/screenshots/mobile-onboarding.png" alt="Mobile welcome screen" width="280" /><br/><sub>Welcome screen</sub></td>
    <td align="center" width="50%"><img src="docs/screenshots/mobile-hero.png" alt="RohWinBghit mobile artwork" width="280" /><br/><sub>App artwork</sub></td>
  </tr>
  <tr>
    <td align="center" width="50%"><img src="docs/screenshots/role-passenger.png" alt="Passenger role" width="180" /><br/><sub>Passenger role</sub></td>
    <td align="center" width="50%"><img src="docs/screenshots/role-driver.png" alt="Driver role" width="180" /><br/><sub>Driver role</sub></td>
  </tr>
</table>

## Architecture

```mermaid
flowchart LR
    Web["Web app (React)"] --> API
    Mobile["Mobile app (Expo)"] --> API
    API["API, Socket.IO and background jobs (Node.js)"] --> PG[("PostgreSQL")]
    API --> Redis[("Redis")]
    API --> Files[("Encrypted files")]
    API --> AI["Identity verification (FastAPI)"]
    API --> Ext["Chargily, Mapbox, Firebase, SendGrid"]
    Scraper["Schedule scraper (Puppeteer)"] --> PG
```

| Folder | Contents | Main tools |
| :--- | :--- | :--- |
| [backend/](backend/) | REST API, WebSocket server, background jobs | Express 4, Socket.IO 4, Knex, BullMQ 6, Zod 4 |
| [backend/ai-service/](backend/ai-service/) | Face match, liveness and anti-spoofing | FastAPI, InsightFace, ONNX Runtime, OpenCV |
| [backend/scraper/](backend/scraper/) | SNTF and SOGRAL schedules | Puppeteer 26, node-cron |
| [frontend-web/](frontend-web/) | Web app for every role | React 18, Vite 8, React Router 7, Tailwind CSS, MapLibre |
| [frontend-mobile/](frontend-mobile/) | iOS and Android app | React Native 0.81, Expo SDK 54, Mapbox, ML Kit |

### On-demand rides

1. The driver goes online. The server checks that their identity and vehicle are approved, then stores their position in Redis.
2. The passenger requests a ride. The server gets the distance from Mapbox and computes the fare, so the app can't set its own price.
3. Nearby drivers are ranked by distance (60%) and driver score (40%). Each one has 30 seconds to answer before the next is asked.
4. The first driver to accept gets the ride. Completing it records the driver's earnings once, even if the request is repeated.

### Identity verification

The user sends both sides of their national ID card and a short video. The AI service returns three scores: how well the face matches the card, whether the person is live, and whether the video shows a photo or a screen. Their weighted total decides the result:

| Role | Approved from | Manual review from |
| :--- | :--- | :--- |
| Driver | 0.80 | 0.60 |
| Passenger | 0.70 | 0.60 |

A very low score on any single check refuses the verification, whatever the total.

## Getting started

### With Docker

You need Docker with Compose.

```bash
cp .env.example .env
# Fill in .env. Generate each secret separately: openssl rand -hex 32

docker compose up -d --build
docker compose exec backend npx knex migrate:latest
docker compose exec backend npx knex seed:run --specific=01_wilayas.js
```

The API listens on `http://localhost:8080`. Compose starts PostgreSQL, Redis, the AI service and the scraper, but not the web app.

### For development

You need Node.js 22.12 or later (CI and Docker use 24), PostgreSQL and Redis.

**API**, on `http://localhost:8080`:

```bash
cd backend
npm install
cp .env.example .env    # set PORT=8080, the DB_* values, REDIS_URL and the secrets
npm run migrate
npm run seed            # wilayas and demo accounts, for development only
npm run dev
```

**Web app**, on `http://localhost:3000`. It forwards `/api` to port 8080:

```bash
cd frontend-web
npm install
npm run dev
```

**Mobile app.** It uses native modules, so it needs a development build and doesn't run in Expo Go:

```bash
cd frontend-mobile
npm install
cp .env.example .env
npx expo run:android    # or run:ios
```

**AI service**, on `http://localhost:8001`. Only needed for identity checks and face boarding:

```bash
cd backend/ai-service
python3.10 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
python download_models.py
ENV=development AI_INTERNAL_SECRET="<same value as the backend>" uvicorn main:app --port 8001
```

## API

All routes start with `/api`. This table lists the main ones. The full list is in [backend/src/routes/](backend/src/routes/).

| Area | Routes |
| :--- | :--- |
| Accounts | `POST /auth/send-otp`, `/auth/verify-otp`, `/auth/complete-registration`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/sessions/logout-all` |
| Trips | `GET /trips/search`, `POST /trips`, `POST /trips/:id/start`, `/trips/:id/complete`, `/trips/:id/cancel`, `GET /track/:token` |
| Bookings | `POST /bookings`, `GET /bookings/my-bookings`, `PATCH /bookings/:id/status`, `POST /bookings/:id/cancel` |
| Boarding | `GET /checkin/ticket-token/:bookingId`, `POST /checkin/scan`, `POST /checkin/:bookingId/verify-face` |
| Rides | `GET /rides/estimate`, `/rides/active`, `/rides/history` |
| Payments | `GET /payments/wallet`, `POST /payments/chargily/checkout`, `/payments/chargily/webhook`, `/payments/wallet/redeem-code`, `/payments/refund/:bookingId` |
| Drivers | `GET /driver/stats`, `POST /driver/withdrawals`, `GET /earnings/summary`, `POST /driver/documents` |
| Trains and buses | `GET /transport/search`, `POST /transport/book`, `POST /transport/bookings/:id/cancel` |
| Identity | `POST /verification/submit-video`, `GET /verification/status` |
| Chat | `GET /chats`, `GET` and `POST /chats/:chatId/messages`, `POST /chats/upload` |
| Administration | `GET /admin/stats`, `/admin/users`, `/admin/kyc/pending`, `PATCH /admin/kyc/:userId/approve`, `/admin/settings` |

Main Socket.IO events:

- **Driver:** `driver:go_online`, `driver:location_update`, `ride:accept`, `ride:decline`, `ride:arrived`, `ride:start`, `ride:complete`
- **Passenger:** `ride:request`, `ride:cancel`
- **Sent by the server:** `ride:offer`, `ride:matched`, `ride:driver_location`, `ride:completed`
- **Chat:** `chat:send`, `chat:receive`, `chat:typing`

## Tests

| Part | Command | Tests |
| :--- | :--- | :--- |
| API | `cd backend && npm test` | 296 |
| WebSocket | `cd backend && npm run test:ws` | 19 |
| Mobile | `cd frontend-mobile && npm run test:ci` | 78 |
| Web | `cd frontend-web && npm test -- --run` | 14 |
| AI service | `cd backend/ai-service && ENV=test AI_MOCK_MODE=true python -m unittest discover tests` | 14 |

The API tests need a migrated PostgreSQL test database, set through the `DB_*` variables. The AI tests replace the face model with a mock.

GitHub Actions runs the API, mobile and web tests on pushes and pull requests to `main`. The WebSocket and AI tests have to be run by hand.

## Security

- **Sessions:** access tokens last 15 minutes. Each refresh token works once, and "log out everywhere" also closes open sockets.
- **Payments:** card details are entered on Chargily's page and never reach this server. Webhooks are accepted only with a valid signature. Wallet and seat changes lock the database row, so two requests can't spend the same money or take the same seat.
- **Documents:** ID cards, verification videos and vehicle papers are encrypted on disk with AES-256-GCM and served only to authorized users.
- **Uploads:** the file's real content is checked, not only its name.
- **Mobile:** tokens are kept in the phone's secure storage, with an optional fingerprint or face lock.
- **Requests:** bodies and IDs are validated, list sizes are capped, and login and code requests are rate limited.

In production, the connection to PostgreSQL uses TLS and checks the certificate. Set `DB_SSL=false` only when the database is on the same private network, as in `docker-compose.yml`.

## License

MIT
