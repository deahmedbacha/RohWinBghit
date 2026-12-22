<div align="center">

<img src="docs/screenshots/app-icon.png" alt="RohWinBghit Logo" width="104" />

# RohWinBghit — روح وين بغيت

**Full-Stack Mobility, Intercity Carpooling, On-Demand Ride-Hailing & Intermodal Transport Platform**

*Covering all **69 Algerian Wilayas** — Web SPA · Native iOS/Android App · Real-Time Geo-Matching Engine · ONNX Biometric KYC Service · CIB/Edahabia Fintech Ledger*

[![CI/CD Pipeline](https://img.shields.io/badge/CI%2FCD-GitHub_Actions-2088FF?logo=githubactions&logoColor=white)](.github/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/Node.js-20_LTS-339933?logo=nodedotjs&logoColor=white)](backend/package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)](frontend-web/tsconfig.json)
[![React](https://img.shields.io/badge/React-18.2-61DAFB?logo=react&logoColor=black)](frontend-web/package.json)
[![Expo](https://img.shields.io/badge/React_Native_0.81-Expo_SDK_54-000020?logo=expo&logoColor=white)](frontend-mobile/package.json)
[![FastAPI](https://img.shields.io/badge/AI_Service-FastAPI_%2B_ONNX-009688?logo=fastapi&logoColor=white)](backend/ai-service/main.py)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL_15-PostGIS-4169E1?logo=postgresql&logoColor=white)](docker-compose.yml)
[![Redis](https://img.shields.io/badge/Redis_7-GEO_%2B_BullMQ-DC382D?logo=redis&logoColor=white)](docker-compose.yml)
[![Tests](https://img.shields.io/badge/Automated_Tests-381%2B_Passing-16A34A?logo=jest&logoColor=white)](#testing--quality-assurance)
[![License: MIT](https://img.shields.io/badge/License-MIT-F59E0B.svg)](https://opensource.org/licenses/MIT)

[Engineering Highlights](#engineering-highlights) •
[Platform Preview](#platform-preview) •
[System Architecture](#system-architecture) •
[Security & Fintech Hardening](#security--fintech-hardening) •
[Technology Stack](#technology-stack) •
[Quick Start](#quick-start)

</div>

---

## Engineering Highlights

**RohWinBghit** (*"Go Where You Want"* in Algerian Darija) is a distributed, production-hardened mobility platform built for Algerian transport infrastructure, local payment rails (**CIB** & **Edahabia** via **Chargily Pay V2**), national identity documents (**Algerian Biometric CIN**), and intermodal rail/coach networks (**SNTF** & **SOGRAL**).

| Engineering Domain | Architecture & Implementation |
| :--- | :--- |
| **Real-Time Geospatial Dispatch** | Sub-second driver discovery via **Redis `GEOSEARCH`**, ranked by a composite matching score (`0.6 * inverse distance + 0.4 * fraud-adjusted driver score`), cascading 30-second Socket.IO ride offers, and Redis pub/sub horizontal scaling. |
| **Biometric AI KYC & Anti-Spoofing** | Isolated **Python FastAPI + ONNX** microservice combining **512-D InsightFace (`antelopev2`)** CIN-to-selfie face matching, a **dual-CNN `MiniFASNet` anti-spoofing ensemble** (`min(P_live)` across 20th-percentile video frames), and optical-flow liveness detection—paired with on-device **MLKit MRZ/OCR** on mobile. |
| **Algerian Fintech & Ledger Safety** | Hosted **Chargily Pay V2** checkout (`CIB` / `Edahabia`) reconciled via raw-body `HMAC-SHA256` (`crypto.timingSafeEqual`) webhooks, `SELECT ... FOR UPDATE` row-level locking on wallet debits and **BaridiMob/CCP** driver withdrawals, idempotent `UNIQUE(ride_id)` earnings constraints, and automatic refund workers. |
| **Intermodal Mobility Hub** | Unified search and wallet ticketing combining peer-to-peer **intercity carpooling** (with intermediate wilaya waypoints and segment pricing), **on-demand urban rides**, and automated **SNTF train / SOGRAL coach** schedule scraping. |
| **Zero-Trust Application Security** | Audience-isolated JWTs (`access`, `refresh`, `registration`), atomic single-use refresh rotation (`SET NX EX`) with cross-tab **Web Locks API**, **AES-256-GCM** encrypted KYC storage at rest, magic-byte upload inspection, HMAC-signed short-lived chat media URLs, and **381+ automated tests** including dedicated security regression suites. |

---

## Platform Preview

### Web Application — Discovery, Geospatial Search & Intermodal Rail/Coach

<div align="center">
  <img src="docs/screenshots/web-home.png" alt="RohWinBghit Web Landing & Intermodal Search" width="100%" />
  <p><sub><b>Landing & Unified Mobility Search</b> — Intercity Carpooling, SOGRAL Coach, and SNTF Rail across 69 Wilayas</sub></p>
</div>

<div align="center">
<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/web-map-search.png" alt="Interactive MapLibre Geospatial Search" width="100%" /><br/>
      <sub><b>Interactive Geospatial Map Search</b> — Live DZD fare pins & corridor filtering across Northern Algeria</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/web-trip-results.png" alt="Intercity Carpooling Search Results" width="100%" /><br/>
      <sub><b>Intercity Trip Results</b> — Verified driver ratings, dynamic filters & instant seat booking</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/web-transport.png" alt="Live SNTF Train & SOGRAL Bus Hub" width="100%" /><br/>
      <sub><b>Intermodal Rail & Coach Hub</b> — Live SNTF Coradia & SOGRAL schedules with class/fare filtering</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/web-auth.png" alt="Phone OTP Authentication" width="100%" /><br/>
      <sub><b>Passwordless Phone OTP Flow</b> — Per-IP & normalized-phone Redis rate limiting with 5-attempt lockout</sub>
    </td>
  </tr>
</table>
</div>

### Web Application — Passenger Fintech Wallet, Driver Operations & Super Admin Console

<div align="center">
<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/web-passenger-wallet.png" alt="Passenger DZD Wallet & Ledger" width="100%" /><br/>
      <sub><b>Passenger DZD Wallet & Ledger</b> — Hosted Chargily V2 (CIB/Edahabia) top-ups, transaction audit trail & PDF export</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/web-passenger-bookings.png" alt="Passenger Reservations Workspace" width="100%" /><br/>
      <sub><b>Passenger Reservations</b> — Real-time booking status, trip details & participant-isolated chat</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/web-driver-dashboard.png" alt="Driver Pilot Mode Dashboard" width="100%" /><br/>
      <sub><b>Driver Pilot Dashboard</b> — Revenue analytics, reliability metrics, KYC badge & trip publishing</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/web-admin-dashboard.png" alt="Super Admin System Console" width="100%" /><br/>
      <sub><b>Super Admin System Console</b> — Live booking activity stream, fleet/KYC counters & platform KPIs</sub>
    </td>
  </tr>
</table>
</div>

<details>
<summary><b>More Web Views — Super Admin User & Role Governance Console</b></summary>
<br/>
<div align="center">
  <img src="docs/screenshots/web-admin-users.png" alt="Super Admin User Management Console" width="100%" /><br/>
  <sub><b>RBAC & Account Governance</b> — Searchable user directory, verification status & formula-safe CSV export</sub>
</div>
</details>

### Native Mobile Experience & Brand System (Expo SDK 54 · React Native 0.81)

<div align="center">
<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/mobile-onboarding.png" alt="Mobile Onboarding Screen" width="280" /><br/>
      <sub><b>Native Mobile Onboarding</b> — Emerald Zenith dark UI & biometric-locked keychain sessions</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/mobile-hero.png" alt="RohWinBghit Brand Identity" width="280" /><br/>
      <sub><b>Brand Identity & Zellige Visual System</b> — Built for iOS & Android with on-device MLKit CIN OCR</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/role-passenger.png" alt="Passenger Mode" width="180" /><br/>
      <sub><b>Passenger Mobile Stack</b> — Live GPS tracking, DZD wallet & QR/Face boarding</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/role-driver.png" alt="Driver Mode" width="180" /><br/>
      <sub><b>Driver Mobile Stack</b> — Real-time Redis GEO offers, surge heatmap & BaridiMob/CCP payouts</sub>
    </td>
  </tr>
</table>
</div>

---

## System Architecture

### 1. High-Level Distributed Architecture

```mermaid
flowchart TB
    subgraph Clients["Client Applications"]
        Web["React 18 + Vite Web SPA (Tailwind, MapLibre GL, TanStack Query)"]
        Mobile["React Native 0.81 + Expo SDK 54 (MLKit OCR, Biometrics, Mapbox)"]
    end

    subgraph Edge["Edge & Transport Security"]
        Proxy["TLS Reverse Proxy & CSP / HSTS Headers"]
    end

    subgraph Core["Backend Core Cluster (Node.js 20 LTS)"]
        API["Express REST API (Zod Validation, Rate Limiters, RBAC)"]
        WS["Socket.IO Real-Time Engine (Ride Dispatch, Live GPS, Chat)"]
        Workers["BullMQ Background Workers (Trip Lifecycle, Ride Cleanup, Surge)"]
    end

    subgraph Internal["Isolated Internal Microservices"]
        AI["FastAPI Biometric AI Service (InsightFace + Dual-CNN MiniFASNet ONNX)"]
        Scraper["Intermodal Schedule Scraper (SNTF Rail & SOGRAL Coach)"]
    end

    subgraph Data["Persistence & State Layer"]
        PG[("PostgreSQL 15 + PostGIS (ACID Ledger, Trips, Encrypted KYC Refs)")]
        Redis[("Redis 7 noeviction (GEOSEARCH, Token Blacklist, BullMQ, Pub/Sub)")]
        Vault[("Encrypted Disk Vault (AES-256-GCM KYC, Vehicle & Driver Docs)")]
    end

    subgraph External["External Gateways"]
        Chargily["Chargily Pay V2 (CIB & Edahabia Hosted Checkout + HMAC Webhooks)"]
        Mapbox["Mapbox Directions & Geocoding API"]
        Notify["Firebase FCM Push + SendGrid Email + SMS OTP"]
    end

    Web -->|"HTTPS + HttpOnly Refresh Cookie + WSS"| Proxy
    Mobile -->|"HTTPS + Hardware SecureStore JWT + WSS"| Proxy
    Proxy --> API
    Proxy --> WS

    API --> PG
    API --> Redis
    API --> Vault
    WS <-->|"Redis Adapter Pub/Sub + GEO"| Redis
    WS --> PG
    Workers --> Redis
    Workers --> PG

    API -->|"Internal Network + X-Internal-Secret HMAC"| AI
    Scraper --> PG

    API --> Chargily
    Chargily -->|"Signed HMAC-SHA256 Webhook"| API
    API --> Mapbox
    WS --> Mapbox
    API --> Notify
```

---

### 2. Biometric AI KYC & Dual-CNN Anti-Spoofing Pipeline

Drivers and passengers undergo multi-layered identity verification built for the Algerian National ID Card (**CIN**), enforcing stricter biometric thresholds server-side for drivers (`0.80` composite / `0.65` face & liveness) vs. passengers (`0.70` composite).

```mermaid
sequenceDiagram
    autonumber
    actor User as Mobile / Web User
    participant App as Expo App (MLKit OCR)
    participant API as Express API (Upload Gate)
    participant Vault as AES-256-GCM Vault
    participant AI as FastAPI AI Service (ONNX)
    participant DB as PostgreSQL

    User->>App: Scan Algerian CIN (Front/Back) + Record 4s Liveness Video
    App->>App: On-device MLKit MRZ/NIN extraction & immediate temp-cache wipe
    App->>API: Multipart upload (cin_recto, cin_verso, liveness_video)
    API->>API: Verify strict MIME && extension + Magic-Byte header & pixel bounds
    API->>Vault: Encrypt biometrics & IDs at rest (AES-256-GCM)
    API->>DB: Lookup authoritative user.role (blocks role-downgrade spoofing)
    API->>AI: POST /verify-full (X-Internal-Secret verified via hmac.compare_digest)
    AI->>AI: 1. InsightFace 512-D ArcFace cosine similarity (CIN vs sampled video frames)
    AI->>AI: 2. Dual-CNN MiniFASNet ensemble (min P_live, 20th-percentile across clip)
    AI->>AI: 3. Temporal inter-frame motion & FFT screen/print moire check
    AI-->>API: Scores { face, liveness, antispoof, composite } + hard_fail flags
    alt Composite >= Role Threshold & No Hard-Fail
        API->>DB: Set identity_status = 'verified' & notify user
    else Borderline Score
        API->>DB: Queue in Super Admin KYC Review (authenticated decrypted blob stream)
    else Spoof / Mismatch Detected
        API->>DB: Reject verification with actionable reason
    end
```

---

### 3. Real-Time Geospatial Ride Matching & Atomic Payout State Machine

```mermaid
sequenceDiagram
    autonumber
    actor Pax as Passenger
    participant WS as Socket.IO Engine
    participant Mapbox as Mapbox Routing API
    participant Redis as Redis 7 (GEO + Presence)
    actor Drv as Verified Driver
    participant PG as PostgreSQL (ACID)

    Drv->>WS: driver:go_online { vehicleId, lat, lng }
    WS->>PG: Assert driver identity_status='verified' & vehicle is_verified=true
    WS->>Redis: GEOADD drivers:online + heartbeat TTL

    Pax->>WS: ride:request { pickup, dropoff, paymentMethod }
    WS->>Mapbox: Authoritative server-side distance & duration (ignores client distance)
    WS->>PG: Compute dynamic surge multiplier & INSERT ride (status='searching')
    WS->>Redis: GEOSEARCH nearby online drivers + rank by (0.6*Proximity + 0.4*DriverScore)
    WS-->>Drv: ride:offer (30s cascading timeout)

    Drv->>WS: ride:accept { rideId }
    WS->>PG: Atomic UPDATE rides SET status='matched' WHERE status='searching'
    WS-->>Pax: ride:matched (driver profile, ETA, masked vehicle plate)

    Drv->>WS: ride:arrived -> ride:start (guarded by status='driver_arriving')
    Drv->>WS: ride:complete (guarded by status='in_progress' inside DB transaction)
    WS->>PG: Atomic status='completed' + INSERT earnings ON CONFLICT (ride_id) DO NOTHING
    WS-->>Pax: ride:completed + rating prompt
```

---

## Security & Fintech Hardening

```mermaid
flowchart LR
    subgraph Auth["Session & Token Isolation"]
        A1["HS256 Audience Separation (access / refresh / registration)"]
        A2["Single-Use Refresh Rotation (Redis SET NX EX + Web Locks)"]
        A3["Millisecond ims Global Logout & Instant Socket Disconnect"]
    end

    subgraph Finance["Financial & Ledger Integrity"]
        F1["PCI-DSS Scope Isolation (Hosted Chargily V2 Only — Zero Raw PAN)"]
        F2["HMAC-SHA256 Raw-Body Webhooks + Amount/Currency Assertions"]
        F3["SELECT FOR UPDATE Locks on Wallets, Seats & Driver Payouts"]
    end

    subgraph DataSec["Data, Media & AI Protection"]
        D1["Magic-Byte Upload Verification + Sandboxed No-Script Headers"]
        D2["AES-256-GCM Encrypted KYC/Vehicle Docs + Authenticated Blob Streams"]
        D3["Internal-Only AI Gate (hmac.compare_digest + Pixel/Size Caps)"]
    end

    Auth --> Finance --> DataSec
```

- **Zero-Trust Session Lifecycle**: Access (`rohwinbghit-users`), Refresh (`rohwinbghit-refresh`), and OTP Registration (`rohwinbghit-registration`) JWTs enforce strict audience isolation. Refresh tokens rotate atomically on every use; global logout, password resets, or admin suspensions revoke active REST tokens and disconnect live Socket.IO sessions immediately.
- **Hardware-Gated Mobile Biometrics**: Mobile tokens live in `Expo SecureStore` (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`) and remain locked out of memory and WebSocket handshakes until `LocalAuthentication` (Face ID / Fingerprint) succeeds. Sign-out purges `TanStack Query` caches and all secondary `Zustand` stores to eliminate cross-account memory leaks.
- **Private Media & Encrypted Vaults**: National IDs, liveness videos, driver licenses, and vehicle registration papers (`carte_grise`, `assurance`, `controle_technique`) are encrypted at rest with **AES-256-GCM** (`authTagLength: 16`) and streamed strictly via authenticated endpoints. Private chat photos and voice notes use short-lived **HMAC-SHA256 signed URLs**.
- **Cryptographic Boarding Passes**: Digital tickets are signed with 256-bit `HMAC-SHA256` verified in constant time alongside optional AI face check-in at departure.

---

## Technology Stack & Workspaces

| Workspace / Service | Directory | Key Technologies |
| :--- | :--- | :--- |
| **Backend API & Workers** | [`backend/`](backend/) | Node.js 20 LTS, Express 4, Socket.IO 4.8 (`@socket.io/redis-adapter`), Knex.js, PostgreSQL 15 / PostGIS, Redis 7 (`ioredis`), BullMQ 5, Zod 4, Sharp, Helmet, Winston |
| **Biometric AI Microservice** | [`backend/ai-service/`](backend/ai-service/) | Python 3.10+, FastAPI, ONNX Runtime, InsightFace (`antelopev2` 512-D ArcFace), `MiniFASNet` Dual-CNN Anti-Spoofing, OpenCV, Pillow |
| **Intermodal Scraper** | [`backend/scraper/`](backend/scraper/) | Node.js 20, Headless Chromium (non-root container), Cron Scheduler (`SNTF` rail & `SOGRAL` bus schedules) |
| **Web Application** | [`frontend-web/`](frontend-web/) | React 18.2, TypeScript 5, Vite 5, Tailwind CSS 3.4, Zustand, TanStack React Query 5, MapLibre GL + React-Leaflet, Recharts, Framer Motion |
| **Mobile Application** | [`frontend-mobile/`](frontend-mobile/) | React Native 0.81, Expo SDK 54, TypeScript 5, React Navigation 6, `@rnmapbox/maps`, MLKit Text Recognition, Expo Camera / SecureStore / Local Authentication, Sentry |
| **Infrastructure & CI/CD** | [`.github/workflows/`](.github/workflows/ci.yml) | Docker Compose (non-root multi-stage images), GitHub Actions (PostgreSQL service tests, GHCR publish, VPS deploy, EAS OTA updates) |

---

## Core API Surface

| Domain | Key Endpoints / Events | Highlights |
| :--- | :--- | :--- |
| **Auth & Sessions** | `POST /api/auth/send-otp`, `/verify-otp`, `/complete-registration`, `/login`, `/refresh`, `/logout`, `/sessions/logout-all` | Per-IP + normalized-phone Redis rate limiting, 5-attempt OTP lockout, single-use refresh token rotation |
| **Intercity Trips** | `GET /api/trips/search`, `POST /api/trips`, `POST /api/trips/:id/start`, `/complete`, `/cancel`, `GET /api/track/:token` | 69 wilayas, intermediate `trip_waypoints` segment pricing, capability-token live GPS trip sharing |
| **Bookings & Check-In** | `POST /api/bookings`, `PATCH /api/bookings/:id/status`, `POST /api/checkin/:bookingId/verify-qr`, `/verify-face` | Row-locked seat allocation, atomic wallet debits/refunds, HMAC-SHA256 QR + AI face boarding |
| **On-Demand Rides (WS)** | `driver:go_online`, `ride:request`, `ride:offer`, `ride:accept`, `ride:arrived`, `ride:start`, `ride:complete` | Authoritative Mapbox routing, dynamic surge pricing, Redis `GEOSEARCH`, idempotent driver earnings |
| **Wallet & Chargily V2** | `POST /api/payments/chargily/checkout`, `/chargily/webhook`, `/redeem-giftcard`, `POST /api/driver/withdrawals` | Hosted CIB/Edahabia checkout, raw-body HMAC verification, `FOR UPDATE` BaridiMob/CCP withdrawal locks |
| **Intermodal Transport** | `GET /api/transport/search`, `POST /api/transport/book`, `POST /api/transport/bookings/:id/cancel` | Unified SNTF train & SOGRAL coach search with instant wallet QR ticketing |
| **Biometric KYC** | `POST /api/verification/submit-video`, `/detect-face`, `GET /api/driver/documents/:id/file` | Encrypted at-rest storage, InsightFace + Dual-CNN anti-spoofing, decrypted blob streaming |
| **Real-Time Chat** | `GET /api/chats`, `POST /api/chats/:chatId/messages`, `/upload`, `WS chat:send`, `chat:typing` | Strict participant authorization on REST & WebSocket rooms, short-lived HMAC-signed voice & image URLs |
| **Super Admin Portal** | `GET /api/admin/stats`, `/kyc/pending`, `PATCH /api/admin/kyc/:id/approve`, `/users/export`, `/settings` | Platform KPIs, decrypted KYC/vehicle moderation, formula-sanitized CSV exports, fraud controls |

---

## Testing & Quality Assurance

Every workspace ships with automated unit, integration, and security regression tests enforced in CI:

| Suite | Command | Coverage Scope |
| :--- | :--- | :--- |
| **Backend REST & Security** | `cd backend && npm test` | **270 tests (27 suites)** — Auth, RBAC escalation blocks, OTP lockout, single-use refresh rotation, Chargily webhook tampering, TOCTOU withdrawal races, magic-byte upload blocking, workers |
| **Backend WebSockets** | `cd backend && npm run test:ws` | **19 integration tests** — Socket handshake revocation, KYC gate on `driver:go_online`, server-side fare enforcement, idempotent `ride:complete`, chat room isolation |
| **Frontend Mobile** | `cd frontend-mobile && npm run test:ci` | **78 tests (5 suites)** — Biometric keychain lock, logout revocation order, cross-account cache wipe, Socket reconnection, Sentry PII scrubber |
| **Frontend Web** | `cd frontend-web && npm test -- --run` | **14 tests** — `ProtectedRoute` null-user guard, safe Chargily/return-path URL validators, cross-site cookie detection |
| **AI Service Security** | `cd backend/ai-service && ENV=test AI_MOCK_MODE=true python3 -m unittest discover tests` | ASGI `X-Internal-Secret` constant-time gate, upload size/dimension caps, static-photo video liveness rejection, ZipSlip protection |

---

## Quick Start

### Option A: Full Stack via Docker Compose

```bash
# 1. Configure root environment secrets (generate distinct 32+ byte hex keys)
cp .env.example .env
# Edit .env -> set DB_PASSWORD, JWT_SECRET, JWT_REFRESH_SECRET, ENCRYPTION_KEY, AI_INTERNAL_SECRET, CORS_ORIGIN

# 2. Build and start PostGIS, Redis 7, AI Verification Service, Scraper & Backend API
docker compose up -d --build

# 3. Run database migrations & seed the 69 Algerian wilayas
docker compose exec backend npx knex migrate:latest
docker compose exec backend npx knex seed:run --specific=01_wilayas.js
```

### Option B: Local Multi-Platform Development

```bash
# 1. Backend API (http://localhost:8080)
cd backend
npm install
cp .env.example .env   # Configure local PostgreSQL, Redis & 32+ char secrets
npm run migrate
npm run seed           # Seeds 69 wilayas + demo passengers, drivers & 57 intercity trips
npm run dev

# 2. Web Application (http://localhost:3000 — proxies /api -> :8080)
cd frontend-web
npm install
npm run dev

# 3. Mobile Application (Expo SDK 54 — iOS Simulator / Android Emulator)
cd frontend-mobile
npm install
npx expo start

# 4. (Optional) Python Biometric AI Microservice (http://localhost:8001)
cd backend/ai-service
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
python download_models.py
ENV=development AI_INTERNAL_SECRET="<same-32-char-secret-as-backend>" uvicorn main:app --port 8001
```

---

## License

Released under the **MIT License**.
