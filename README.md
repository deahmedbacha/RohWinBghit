# RohWinBghit - Multi-Platform Ecosystem

<p align="center">
  <strong>🇩🇿 روح وين بغيت - Go Where You Want 🇩🇿</strong>
</p>

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![React](https://img.shields.io/badge/React-18.2-blue)](https://reactjs.org/)
[![React Native](https://img.shields.io/badge/React%20Native-0.81-blue)](https://reactnative.dev/)
[![Expo](https://img.shields.io/badge/Expo-SDK%2054-purple)](https://expo.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-18+-green)](https://nodejs.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-14+-blue)](https://www.postgresql.org/)

**RohWinBghit** (روح وين بغيت — "Go Where You Want" in Algerian dialect) is the first comprehensive carpooling and transportation platform built specifically for the **Algerian market**. It connects passengers with drivers across all 58 wilayas through a modern web app and a native mobile app, backed by a robust Node.js API.

---

## 🚀 Features

### Core Functionality
- 🚗 **Carpooling & Transportation** — Publish, search, and book intercity rides
- 🔐 **Biometric Security** — Face ID verification for drivers
- 💰 **Dynamic Pricing** — AI-powered surge pricing based on demand/supply
- 💳 **Multiple Payment Methods** — CIB, Edahabia, Cash, Stripe, PayPal
- 💬 **Real-time Chat** — WebSocket-based messaging between passengers and drivers
- 📍 **Live Tracking** — GPS tracking for trips in progress
- 🎫 **QR Code Tickets** — Digital tickets with QR verification

### Security & Compliance
- AES-256-GCM encryption for sensitive data (license plates, PII)
- JWT authentication with refresh tokens
- GDPR-compliant data handling
- PCI-DSS ready payment processing

---

## 📁 Project Structure

```
rohwinbghit/
├── backend/                        # Node.js / Express API
│   ├── src/
│   │   ├── config/                 # Database configuration (Knex)
│   │   ├── models/                 # Data models (User, Trip, Booking, etc.)
│   │   ├── services/               # Business logic & design patterns
│   │   │   ├── email.service.js
│   │   │   ├── encryption.service.js
│   │   │   └── patterns/
│   │   │       ├── pricing/        # Standard & dynamic pricing strategies
│   │   │       ├── payment/        # CIB, Edahabia, Cash, Stripe, PayPal strategies
│   │   │       └── notification/   # Email, Push, SMS observers
│   │   ├── utils/                  # JWT, response helpers, date utils
│   │   └── server.js               # Express app entry point (routes + middleware)
│   ├── migrations/                 # Knex database migrations
│   ├── seeds/                      # Seed data (wilayas)
│   └── uploads/                    # User-uploaded files (vehicle images)
│
├── frontend-web/                   # React + Vite Web Application
│   ├── src/
│   │   ├── components/             # Reusable UI components
│   │   │   ├── admin/              # Admin-specific components
│   │   │   ├── chat/               # Chat interface
│   │   │   ├── common/             # Button, Card, Input, SearchForm, etc.
│   │   │   ├── layout/             # Navbar, Footer, AdminLayout, DriverLayout
│   │   │   └── trips/              # TripCard, TripMap
│   │   ├── pages/                  # Page components
│   │   │   ├── admin/              # Dashboard, UsersManagement, VehiclesVerification
│   │   │   ├── auth/               # Login, Register, ForgotPassword, ResetPassword
│   │   │   ├── booking/            # Checkout, Confirmation
│   │   │   ├── chat/               # Chat, Inbox
│   │   │   ├── driver/             # DriverDashboard, PublishTrip, MyVehicles, Wallet
│   │   │   ├── passenger/          # PassengerDashboard, MyBookings, Profile, History
│   │   │   └── trips/              # Search, Results, Details
│   │   ├── services/api.ts         # Axios API client
│   │   ├── store/authStore.ts      # Zustand auth state
│   │   ├── constants/              # Design tokens, wilaya coordinates
│   │   ├── types/                  # TypeScript type definitions
│   │   └── utils/                  # Helpers (cn, dateUtil)
│   └── public/                     # Static assets
│
└── frontend-mobile/                # React Native + Expo Mobile App
    ├── App.tsx                     # App entry point
    ├── src/
    │   ├── screens/                # Screen components
    │   │   ├── auth/               # LoginScreen, RegisterScreen
    │   │   ├── main/               # Home, Search, Trips, Messages, Profile
    │   │   ├── passenger/          # BookingScreen, TicketScreen
    │   │   └── driver/             # PublishTripScreen
    │   ├── navigation/             # AppNavigator (React Navigation)
    │   ├── services/api.ts         # Axios API client
    │   ├── store/authStore.ts      # Zustand auth state
    │   ├── constants/              # Theme, colors, config
    │   └── types/                  # TypeScript type definitions
    └── assets/                     # Images, fonts
```

---

## 🛠️ Technology Stack

### Backend
| Category | Technology |
|----------|-----------|
| Runtime | Node.js 18+ |
| Framework | Express.js 4.18 |
| Database | PostgreSQL 14+ with Knex.js 3.1 |
| Authentication | JWT (jsonwebtoken) + bcryptjs |
| Encryption | AES-256-GCM (custom service) |
| Real-time | Socket.io 4.7 |
| Payments | Stripe 14, PayPal SDK |
| Notifications | Firebase Admin 12, SendGrid 8, Twilio 4 |
| File Upload | Multer + Sharp |
| Biometrics | face-api.js + TensorFlow.js |
| Caching | ioredis (Redis) |
| Logging | Winston + Morgan |

### Frontend Web
| Category | Technology |
|----------|-----------|
| Framework | React 18.2 with TypeScript 5.2 |
| Build Tool | Vite 5 |
| Styling | Tailwind CSS 3.4 |
| State Management | Zustand 4.4 |
| Data Fetching | TanStack Query (React Query) 5 |
| Forms | React Hook Form 7 + Zod 3 |
| Maps | Leaflet / React-Leaflet + MapLibre GL |
| Charts | Recharts 2.10 |
| Animations | Framer Motion 10 |
| Routing | React Router DOM 6 |
| Payments | Stripe React 2.4 |

### Frontend Mobile
| Category | Technology |
|----------|-----------|
| Framework | React Native 0.81 with Expo SDK 54 |
| Navigation | React Navigation 6 (native-stack + bottom-tabs) |
| State Management | Zustand 4.4 |
| UI Components | React Native Paper 5.11 |
| Maps | React Native Maps 1.20 |
| Storage | AsyncStorage + Expo SecureStore |
| Biometrics | Expo Local Authentication |
| Notifications | Expo Notifications |
| QR Codes | react-native-qrcode-svg |
| Real-time | Socket.io Client 4.7 |

---

## 🚀 Getting Started

### Prerequisites
- **Node.js** 18+ and npm
- **PostgreSQL** 14+
- **Redis** (optional, for caching)
- **Expo CLI** (for mobile development)

### 1. Backend Setup

```bash
cd backend

# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Edit .env with your database credentials and API keys

# Run migrations
npm run migrate

# Seed data (wilayas)
npm run seed

# Start development server
npm run dev
```

The API will be available at `http://localhost:3000/api`.

### 2. Web Frontend Setup

```bash
cd frontend-web

# Install dependencies
npm install

# Start development server
npm run dev
```

The web app will be available at `http://localhost:5173`.

### 3. Mobile App Setup

```bash
cd frontend-mobile

# Install dependencies
npm install

# Start Expo development server
npm start

# Run on iOS simulator
npm run ios

# Run on Android emulator
npm run android
```

---

## � API Endpoints

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| `POST` | `/api/auth/register` | Register a new user | ❌ |
| `POST` | `/api/auth/login` | Login | ❌ |
| `POST` | `/api/auth/refresh` | Refresh access token | ❌ |
| `GET`  | `/api/auth/profile` | Get current user profile | ✅ |
| `POST` | `/api/auth/logout` | Logout (blacklist token) | ✅ |
| `POST` | `/api/auth/forgot-password` | Request password reset | ❌ |
| `GET`  | `/api/trips/search` | Search available trips | ❌ |
| `POST` | `/api/trips` | Publish a new trip | ✅ |
| `GET`  | `/api/trips/:id` | Get trip details | ❌ |
| `GET`  | `/api/trips/my-trips` | Get driver's own trips | ✅ |
| `POST` | `/api/bookings` | Book a trip | ✅ |
| `GET`  | `/api/bookings/my-bookings` | Get passenger's bookings | ✅ |
| `GET`  | `/api/vehicles` | Get driver's vehicles | ✅ |
| `POST` | `/api/vehicles` | Add a vehicle | ✅ |
| `GET`  | `/api/wilayas` | List all 58 wilayas | ❌ |
| `GET`  | `/api/reviews` | Get reviews | ✅ |
| `POST` | `/api/reviews` | Submit a review | ✅ |
| `GET`  | `/api/chats` | Get chat conversations | ✅ |
| `POST` | `/api/chats` | Send a message | ✅ |

---

## �📊 Database Schema

### Core Tables
| Table | Description |
|-------|-------------|
| `users` | User accounts (passengers, drivers, admins) |
| `vehicles` | Driver vehicles with encrypted license plates |
| `trips` | Published trips/rides |
| `bookings` | Trip reservations |
| `reviews` | User ratings and reviews |
| `wilayas` | All 58 Algerian provinces with coordinates |
| `routes` | Popular routes with distance/duration |
| `payments` | Payment transactions |
| `chats` | Chat messages |

---

## 🔐 Security Features

### Data Encryption
- License plates encrypted with AES-256-GCM
- Sensitive PII encrypted at rest
- Secure key management with environment variables

### Authentication
- JWT access tokens (15 min expiry)
- Refresh tokens (7 day expiry)
- Token blacklisting on logout
- Password hashing with bcrypt (12 rounds)

### Payment Security
- PCI-DSS compliant payment processing
- 3D Secure for card payments
- Webhook signature verification

---

## 🎯 Design Patterns

### Backend
1. **Strategy Pattern** — Pricing strategies (standard, dynamic) and payment strategies (CIB, Edahabia, Cash, Stripe, PayPal)
2. **Factory Pattern** — Payment method creation via `payment.factory.js`
3. **Observer Pattern** — Notification system (email, push, SMS observers)
4. **MVC Architecture** — Models → Server routes → Response utilities

### Frontend
1. **Component Composition** — Reusable UI components (`Button`, `Card`, `Input`, `Badge`)
2. **Custom Hooks** — Logic reuse via React hooks
3. **Centralized State** — Zustand stores for auth state
4. **API Layer** — Axios-based API services with TanStack Query caching

---

## 🌍 Algerian Market Features

### Localized Payment Methods
- **CIB** (Carte Interbancaire) — Algerian bank cards
- **Edahabia** — Algerian postal service cards (Barid El Djazaïr)
- **Cash** — Pay driver directly
- **Stripe / PayPal** — International cards

### Geography
- All **58 Algerian wilayas** (provinces) with GPS coordinates
- Popular routes database with distance and duration
- Wilaya-based trip search

### Language Support
- **French** (primary interface language)
- **Arabic** (secondary)
- **English** (optional)

---

## 📱 Mobile App Capabilities

- **Biometric Auth** — Face ID / Touch ID via Expo Local Authentication
- **Push Notifications** — Trip updates, messages via Expo Notifications
- **GPS Location** — Real-time location sharing via Expo Location
- **Camera Access** — Vehicle photos via Expo Image Picker
- **Secure Storage** — Tokens stored in Expo SecureStore
- **QR Code Tickets** — Digital tickets with QR verification

---

## 🧪 Testing

```bash
# Backend tests (Jest + Supertest)
cd backend && npm test

# Web frontend (lint check)
cd frontend-web && npm run lint

# Mobile tests
cd frontend-mobile && npm test
```

---

## 📈 Performance Optimization

### Backend
- Database query optimization with indexes
- Redis caching for frequently accessed data
- Rate limiting (100 requests / 15 min window)
- Response compression middleware
- 10MB request body limit

### Frontend
- Code splitting and lazy loading
- Image optimization
- Debounced search inputs
- TanStack Query caching + stale-while-revalidate

---

## 🚀 Deployment

### Backend (Production)
```bash
cd backend
npm start    # Starts node src/server.js
```

### Web (Vercel / Netlify)
```bash
cd frontend-web
npm run build    # Outputs to dist/
# Deploy the dist/ folder
```

### Mobile (EAS Build)
```bash
cd frontend-mobile
eas build --platform all
eas submit --platform all
```

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📄 License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.

---

## 🙏 Acknowledgments

- Algerian tech community for feedback and support
- Open source contributors
- Beta testers across all 58 wilayas

---

<p align="center">
  <strong>Made with ❤️ in Algeria</strong>
</p>
<p align="center">
  🇩🇿 روح وين بغيت - Go Where You Want 🇩🇿
</p>



```
rohwinbghit
├─ .easignore
├─ .idea
│  ├─ RohWinBghit.iml
│  ├─ markdown.xml
│  ├─ misc.xml
│  ├─ modules.xml
│  └─ vcs.xml
├─ README.md
├─ backend
│  ├─ ai-service
│  │  ├─ .pyre_configuration
│  │  ├─ Dockerfile
│  │  ├─ main.py
│  │  ├─ models
│  │  │  └─ models
│  │  │     ├─ buffalo_l
│  │  │     │  ├─ 1k3d68.onnx
│  │  │     │  ├─ 2d106det.onnx
│  │  │     │  ├─ det_10g.onnx
│  │  │     │  ├─ genderage.onnx
│  │  │     │  └─ w600k_r50.onnx
│  │  │     └─ buffalo_l.zip
│  │  ├─ requirements.txt
│  │  ├─ services
│  │  │  ├─ antispoof.py
│  │  │  ├─ face_analyzer.py
│  │  │  └─ liveness_detector.py
│  │  └─ test_ai_endpoint.py
│  ├─ check_db.js
│  ├─ docker-compose.yml
│  ├─ knexfile.js
│  ├─ migrations
│  │  ├─ 20260211151843_initial_schema.js
│  │  ├─ 20260211155410_add_image_and_condition_to_vehicles.js
│  │  ├─ 20260211165853_update_trips_and_vehicles_schema.js
│  │  ├─ 20260211193200_fix_missing_trip_columns.js
│  │  ├─ 20260211235032_add_verification_fields_to_users.js
│  │  ├─ 20260212143108_add_reviews_table.js
│  │  ├─ 20260212151851_create_chat_tables.js
│  │  ├─ 20260213174613_update_trip_and_user_statuses.js
│  │  ├─ 20260213180115_drop_trip_status_constraint.js
│  │  ├─ 20260213180634_drop_booking_status_constraint.js
│  │  ├─ 20260217220000_add_reset_token_to_users.js
│  │  ├─ 20260227022123_create_otp_verifications_table.js
│  │  ├─ 20260228001600_add_rating_and_seats_fields.js
│  │  ├─ 20260228001700_create_rides_table.js
│  │  ├─ 20260228001800_create_surge_pricing_rules.js
│  │  ├─ 20260228001900_create_earnings_table.js
│  │  ├─ 20260228002000_create_ratings_table.js
│  │  ├─ 20260301000000_create_trip_requests.js
│  │  ├─ 20260307223500_add_trip_waypoints.js
│  │  ├─ 20260308010915_add_identity_verification.js
│  │  ├─ 20260314120000_add_otp_and_reset_token_to_users.js
│  │  ├─ 20260314134141_add_wallet_and_gift_cards.js
│  │  ├─ 20260316040000_add_passenger_docs_to_users.js
│  │  └─ 20260317164900_add_verification_v2_columns.js
│  ├─ package-lock.json
│  ├─ package.json
│  ├─ seeds
│  │  ├─ 01_wilayas.js
│  │  ├─ 02_test_data.js
│  │  └─ seed_gift_cards.js
│  ├─ src
│  │  ├─ config
│  │  │  ├─ database.js
│  │  │  └─ redis.js
│  │  ├─ controllers
│  │  │  ├─ admin.controller.js
│  │  │  ├─ auth.controller.js
│  │  │  ├─ bookings.controller.js
│  │  │  ├─ chats.controller.js
│  │  │  ├─ driver.controller.js
│  │  │  ├─ earnings.controller.js
│  │  │  ├─ payments.controller.js
│  │  │  ├─ ratings.controller.js
│  │  │  ├─ reviews.controller.js
│  │  │  ├─ rides.controller.js
│  │  │  ├─ trips.controller.js
│  │  │  ├─ users.controller.js
│  │  │  ├─ vehicles.controller.js
│  │  │  ├─ verification.controller.js
│  │  │  └─ wilayas.controller.js
│  │  ├─ middlewares
│  │  │  ├─ auth.middleware.js
│  │  │  ├─ error.middleware.js
│  │  │  ├─ validate.middleware.js
│  │  │  └─ verification.middleware.js
│  │  ├─ models
│  │  │  ├─ Booking.model.js
│  │  │  ├─ Chat.model.js
│  │  │  ├─ Review.model.js
│  │  │  ├─ Route.model.js
│  │  │  ├─ Trip.model.js
│  │  │  ├─ User.model.js
│  │  │  ├─ Vehicle.model.js
│  │  │  └─ Wilaya.model.js
│  │  ├─ routes
│  │  │  ├─ admin.routes.js
│  │  │  ├─ auth.routes.js
│  │  │  ├─ bookings.routes.js
│  │  │  ├─ chats.routes.js
│  │  │  ├─ driver.routes.js
│  │  │  ├─ earnings.routes.js
│  │  │  ├─ payments.routes.js
│  │  │  ├─ ratings.routes.js
│  │  │  ├─ reviews.routes.js
│  │  │  ├─ rides.routes.js
│  │  │  ├─ trips.routes.js
│  │  │  ├─ users.routes.js
│  │  │  ├─ vehicles.routes.js
│  │  │  ├─ verification.routes.js
│  │  │  └─ wilayas.routes.js
│  │  ├─ server.js
│  │  ├─ services
│  │  │  ├─ email.service.js
│  │  │  ├─ encryption.service.js
│  │  │  ├─ fare.service.js
│  │  │  ├─ location.service.js
│  │  │  ├─ matching.service.js
│  │  │  ├─ patterns
│  │  │  │  ├─ notification
│  │  │  │  │  ├─ email.observer.js
│  │  │  │  │  ├─ push.observer.js
│  │  │  │  │  └─ sms.observer.js
│  │  │  │  ├─ payment
│  │  │  │  │  ├─ cash.strategy.js
│  │  │  │  │  ├─ cib.strategy.js
│  │  │  │  │  ├─ edahabia.strategy.js
│  │  │  │  │  ├─ payment.factory.js
│  │  │  │  │  ├─ paypal.strategy.js
│  │  │  │  │  └─ stripe.strategy.js
│  │  │  │  └─ pricing
│  │  │  │     ├─ dynamic.pricing.js
│  │  │  │     ├─ index.js
│  │  │  │     └─ standard.pricing.js
│  │  │  └─ surge.service.js
│  │  ├─ utils
│  │  │  ├─ date.util.js
│  │  │  ├─ jwt.util.js
│  │  │  ├─ pick-fields.util.js
│  │  │  ├─ response.util.js
│  │  │  ├─ token-blacklist.js
│  │  │  └─ trip-state-machine.js
│  │  └─ validators
│  │     ├─ auth.validator.js
│  │     ├─ booking.validator.js
│  │     ├─ review.validator.js
│  │     ├─ trip.validator.js
│  │     ├─ user.validator.js
│  │     └─ vehicle.validator.js
│  ├─ test_db.js
│  ├─ test_search.js
│  └─ uploads
│     ├─ general
│     ├─ vehicles
│     │  ├─ vehicle-1770826050420-319347981.jpeg
│     │  └─ vehicle-1770844731441-69507039.jpeg
│     └─ verifications
│        ├─ cin_recto-1773768982923-431993802.jpg
│        ├─ cin_recto-1773773435085-585177797.jpg
│        ├─ cin_verso-1773768983284-611564606.jpg
│        ├─ cin_verso-1773773435832-560807245.jpg
│        ├─ liveness_video-1773768983697-144521933.mp4
│        └─ liveness_video-1773773436466-293156423.mp4
├─ frontend-mobile
│  ├─ .easignore
│  ├─ .npmrc
│  ├─ App.tsx
│  ├─ android
│  │  ├─ .gradle
│  │  │  ├─ 8.14.3
│  │  │  │  ├─ checksums
│  │  │  │  │  ├─ checksums.lock
│  │  │  │  │  ├─ md5-checksums.bin
│  │  │  │  │  └─ sha1-checksums.bin
│  │  │  │  ├─ executionHistory
│  │  │  │  │  ├─ executionHistory.bin
│  │  │  │  │  └─ executionHistory.lock
│  │  │  │  ├─ expanded
│  │  │  │  ├─ fileChanges
│  │  │  │  │  └─ last-build.bin
│  │  │  │  ├─ fileHashes
│  │  │  │  │  ├─ fileHashes.bin
│  │  │  │  │  ├─ fileHashes.lock
│  │  │  │  │  └─ resourceHashesCache.bin
│  │  │  │  ├─ gc.properties
│  │  │  │  └─ vcsMetadata
│  │  │  ├─ buildOutputCleanup
│  │  │  │  ├─ buildOutputCleanup.lock
│  │  │  │  ├─ cache.properties
│  │  │  │  └─ outputFiles.bin
│  │  │  ├─ noVersion
│  │  │  │  └─ buildLogic.lock
│  │  │  └─ vcs-1
│  │  │     └─ gc.properties
│  │  ├─ app
│  │  │  ├─ .cxx
│  │  │  │  ├─ Debug
│  │  │  │  │  └─ 732v7111
│  │  │  │  │     ├─ arm64-v8a
│  │  │  │  │     │  ├─ .cmake
│  │  │  │  │     │  │  └─ api
│  │  │  │  │     │  │     └─ v1
│  │  │  │  │     │  │        ├─ query
│  │  │  │  │     │  │        │  └─ client-agp
│  │  │  │  │     │  │        │     ├─ cache-v2
│  │  │  │  │     │  │        │     ├─ cmakeFiles-v1
│  │  │  │  │     │  │        │     └─ codemodel-v2
│  │  │  │  │     │  │        └─ reply
│  │  │  │  │     │  │           ├─ cache-v2-4cb895d074763f77b337.json
│  │  │  │  │     │  │           ├─ cmakeFiles-v1-a8c30213e02e488b2f02.json
│  │  │  │  │     │  │           ├─ codemodel-v2-35d3c23298ee23f213f6.json
│  │  │  │  │     │  │           ├─ directory-.-Debug-f5ebdc15457944623624.json
│  │  │  │  │     │  │           ├─ directory-RNDateTimePickerCGen_autolinked_build-Debug-a32e53912b2d8ce183c6.json
│  │  │  │  │     │  │           ├─ directory-RNSentrySpec_autolinked_build-Debug-69d866a841b055707f45.json
│  │  │  │  │     │  │           ├─ directory-RNVectorIconsSpec_autolinked_build-Debug-51f5462cb0a862992fda.json
│  │  │  │  │     │  │           ├─ directory-lottiereactnative_autolinked_build-Debug-52ce84b9df68da34f37e.json
│  │  │  │  │     │  │           ├─ directory-rnasyncstorage_autolinked_build-Debug-c5c34f155914c576c873.json
│  │  │  │  │     │  │           ├─ directory-rngesturehandler_codegen_autolinked_build-Debug-fa7414091176092d7142.json
│  │  │  │  │     │  │           ├─ directory-rnmapbox_maps_specs_autolinked_build-Debug-f7661e7c563ae932324c.json
│  │  │  │  │     │  │           ├─ directory-rnreanimated_autolinked_build-Debug-4889dd3fbbc04204566e.json
│  │  │  │  │     │  │           ├─ directory-rnscreens_autolinked_build-Debug-2eec5e02c9b2a39a1bb4.json
│  │  │  │  │     │  │           ├─ directory-rnsvg_autolinked_build-Debug-158221b2ec72774187d7.json
│  │  │  │  │     │  │           ├─ directory-rnworklets_autolinked_build-Debug-c1f76b10889e27aa0c20.json
│  │  │  │  │     │  │           ├─ directory-safeareacontext_autolinked_build-Debug-4898b8768985f3303fa2.json
│  │  │  │  │     │  │           ├─ index-2026-03-17T21-09-04-0769.json
│  │  │  │  │     │  │           ├─ target-appmodules-Debug-c0b59b6ef6ca8c5f3c03.json
│  │  │  │  │     │  │           ├─ target-react_codegen_RNDateTimePickerCGen-Debug-a0e89b538b295e32365f.json
│  │  │  │  │     │  │           ├─ target-react_codegen_RNSentrySpec-Debug-a8e2ced8017421730214.json
│  │  │  │  │     │  │           ├─ target-react_codegen_RNVectorIconsSpec-Debug-99769c3a14048ad75f73.json
│  │  │  │  │     │  │           ├─ target-react_codegen_lottiereactnative-Debug-ae21cfb45fe56ebf1c2d.json
│  │  │  │  │     │  │           ├─ target-react_codegen_rnasyncstorage-Debug-6c22b9ee836703320689.json
│  │  │  │  │     │  │           ├─ target-react_codegen_rngesturehandler_codegen-Debug-c4def032d681d283ca18.json
│  │  │  │  │     │  │           ├─ target-react_codegen_rnmapbox_maps_specs-Debug-4eece3c3c29e0394f11c.json
│  │  │  │  │     │  │           ├─ target-react_codegen_rnreanimated-Debug-1f9eafe459d395007131.json
│  │  │  │  │     │  │           ├─ target-react_codegen_rnscreens-Debug-b8e4f587b2cda0e24102.json
│  │  │  │  │     │  │           ├─ target-react_codegen_rnsvg-Debug-4b078e93d91cc46ac485.json
│  │  │  │  │     │  │           ├─ target-react_codegen_rnworklets-Debug-79a613edaa74ee33121f.json
│  │  │  │  │     │  │           └─ target-react_codegen_safeareacontext-Debug-45272131cacccd93a801.json
│  │  │  │  │     │  ├─ .ninja_deps
│  │  │  │  │     │  ├─ .ninja_log
│  │  │  │  │     │  ├─ CMakeCache.txt
│  │  │  │  │     │  ├─ CMakeFiles
│  │  │  │  │     │  │  ├─ 3.22.1-g37088a8
│  │  │  │  │     │  │  │  ├─ CMakeCCompiler.cmake
│  │  │  │  │     │  │  │  ├─ CMakeCXXCompiler.cmake
│  │  │  │  │     │  │  │  ├─ CMakeDetermineCompilerABI_C.bin
│  │  │  │  │     │  │  │  ├─ CMakeDetermineCompilerABI_CXX.bin
│  │  │  │  │     │  │  │  ├─ CMakeSystem.cmake
│  │  │  │  │     │  │  │  ├─ CompilerIdC
│  │  │  │  │     │  │  │  │  ├─ CMakeCCompilerId.c
│  │  │  │  │     │  │  │  │  ├─ CMakeCCompilerId.o
│  │  │  │  │     │  │  │  │  └─ tmp
│  │  │  │  │     │  │  │  └─ CompilerIdCXX
│  │  │  │  │     │  │  │     ├─ CMakeCXXCompilerId.cpp
│  │  │  │  │     │  │  │     ├─ CMakeCXXCompilerId.o
│  │  │  │  │     │  │  │     └─ tmp
│  │  │  │  │     │  │  ├─ CMakeTmp
│  │  │  │  │     │  │  ├─ TargetDirectories.txt
│  │  │  │  │     │  │  ├─ VerifyGlobs.cmake
│  │  │  │  │     │  │  ├─ _CMakeLTOTest-CXX
│  │  │  │  │     │  │  │  ├─ bin
│  │  │  │  │     │  │  │  │  ├─ .ninja_deps
│  │  │  │  │     │  │  │  │  ├─ .ninja_log
│  │  │  │  │     │  │  │  │  ├─ CMakeCache.txt
│  │  │  │  │     │  │  │  │  ├─ CMakeFiles
│  │  │  │  │     │  │  │  │  │  ├─ TargetDirectories.txt
│  │  │  │  │     │  │  │  │  │  ├─ boo.dir
│  │  │  │  │     │  │  │  │  │  │  └─ main.cpp.o
│  │  │  │  │     │  │  │  │  │  ├─ cmake.check_cache
│  │  │  │  │     │  │  │  │  │  ├─ foo.dir
│  │  │  │  │     │  │  │  │  │  │  └─ foo.cpp.o
│  │  │  │  │     │  │  │  │  │  └─ rules.ninja
│  │  │  │  │     │  │  │  │  ├─ build.ninja
│  │  │  │  │     │  │  │  │  ├─ cmake_install.cmake
│  │  │  │  │     │  │  │  │  └─ libfoo.a
│  │  │  │  │     │  │  │  └─ src
│  │  │  │  │     │  │  │     ├─ CMakeLists.txt
│  │  │  │  │     │  │  │     ├─ foo.cpp
│  │  │  │  │     │  │  │     └─ main.cpp
│  │  │  │  │     │  │  ├─ appmodules.dir
│  │  │  │  │     │  │  │  ├─ OnLoad.cpp.o
│  │  │  │  │     │  │  │  └─ Users
│  │  │  │  │     │  │  │     └─ mohamed
│  │  │  │  │     │  │  │        └─ rohwinbghit
│  │  │  │  │     │  │  │           └─ frontend-mobile
│  │  │  │  │     │  │  │              └─ android
│  │  │  │  │     │  │  │                 └─ app
│  │  │  │  │     │  │  ├─ cmake.check_cache
│  │  │  │  │     │  │  ├─ cmake.verify_globs
│  │  │  │  │     │  │  └─ rules.ninja
│  │  │  │  │     │  ├─ additional_project_files.txt
│  │  │  │  │     │  ├─ android_gradle_build.json
│  │  │  │  │     │  ├─ android_gradle_build_mini.json
│  │  │  │  │     │  ├─ build.ninja
│  │  │  │  │     │  ├─ build_file_index.txt
│  │  │  │  │     │  ├─ cmake_install.cmake
│  │  │  │  │     │  ├─ compile_commands.json
│  │  │  │  │     │  ├─ compile_commands.json.bin
│  │  │  │  │     │  ├─ configure_fingerprint.bin
│  │  │  │  │     │  ├─ metadata_generation_command.txt
│  │  │  │  │     │  ├─ prefab_config.json
│  │  │  │  │     │  └─ symbol_folder_index.txt
│  │  │  │  │     ├─ armeabi-v7a
│  │  │  │  │     │  ├─ .cmake
│  │  │  │  │     │  │  └─ api
│  │  │  │  │     │  │     └─ v1
│  │  │  │  │     │  │        ├─ query
│  │  │  │  │     │  │        │  └─ client-agp
│  │  │  │  │     │  │        │     ├─ cache-v2
│  │  │  │  │     │  │        │     ├─ cmakeFiles-v1
│  │  │  │  │     │  │        │     └─ codemodel-v2
│  │  │  │  │     │  │        └─ reply
│  │  │  │  │     │  │           ├─ cache-v2-19b2eae39ee9303a7e34.json
│  │  │  │  │     │  │           ├─ cmakeFiles-v1-c247f36826b151809a2d.json
│  │  │  │  │     │  │           ├─ codemodel-v2-d027f12f7005a5b1d46d.json
│  │  │  │  │     │  │           ├─ directory-.-Debug-f5ebdc15457944623624.json
│  │  │  │  │     │  │           ├─ directory-RNDateTimePickerCGen_autolinked_build-Debug-a32e53912b2d8ce183c6.json
│  │  │  │  │     │  │           ├─ directory-RNSentrySpec_autolinked_build-Debug-69d866a841b055707f45.json
│  │  │  │  │     │  │           ├─ directory-RNVectorIconsSpec_autolinked_build-Debug-51f5462cb0a862992fda.json
│  │  │  │  │     │  │           ├─ directory-lottiereactnative_autolinked_build-Debug-52ce84b9df68da34f37e.json
│  │  │  │  │     │  │           ├─ directory-rnasyncstorage_autolinked_build-Debug-c5c34f155914c576c873.json
│  │  │  │  │     │  │           ├─ directory-rngesturehandler_codegen_autolinked_build-Debug-fa7414091176092d7142.json
│  │  │  │  │     │  │           ├─ directory-rnmapbox_maps_specs_autolinked_build-Debug-f7661e7c563ae932324c.json
│  │  │  │  │     │  │           ├─ directory-rnreanimated_autolinked_build-Debug-4889dd3fbbc04204566e.json
│  │  │  │  │     │  │           ├─ directory-rnscreens_autolinked_build-Debug-2eec5e02c9b2a39a1bb4.json
│  │  │  │  │     │  │           ├─ directory-rnsvg_autolinked_build-Debug-158221b2ec72774187d7.json
│  │  │  │  │     │  │           ├─ directory-rnworklets_autolinked_build-Debug-c1f76b10889e27aa0c20.json
│  │  │  │  │     │  │           ├─ directory-safeareacontext_autolinked_build-Debug-4898b8768985f3303fa2.json
│  │  │  │  │     │  │           ├─ index-2026-03-17T21-09-07-0870.json
│  │  │  │  │     │  │           ├─ target-appmodules-Debug-1a583c5c7c6247cbd493.json
│  │  │  │  │     │  │           ├─ target-react_codegen_RNDateTimePickerCGen-Debug-a6e5d5dd78832ba7b69a.json
│  │  │  │  │     │  │           ├─ target-react_codegen_RNSentrySpec-Debug-f3ca6bdcdc5f1287c287.json
│  │  │  │  │     │  │           ├─ target-react_codegen_RNVectorIconsSpec-Debug-f5641feee480efdf110e.json
│  │  │  │  │     │  │           ├─ target-react_codegen_lottiereactnative-Debug-5b0409157d7e21414b6d.json
│  │  │  │  │     │  │           ├─ target-react_codegen_rnasyncstorage-Debug-2a0fba45952a6f2d35f4.json
│  │  │  │  │     │  │           ├─ target-react_codegen_rngesturehandler_codegen-Debug-ffb089b6bcde4b03095d.json
│  │  │  │  │     │  │           ├─ target-react_codegen_rnmapbox_maps_specs-Debug-56af018e3b9d894f366e.json
│  │  │  │  │     │  │           ├─ target-react_codegen_rnreanimated-Debug-332e2a9817e20a857616.json
│  │  │  │  │     │  │           ├─ target-react_codegen_rnscreens-Debug-1ea229e1591f083142a4.json
│  │  │  │  │     │  │           ├─ target-react_codegen_rnsvg-Debug-5d219ce40be0ebc10a81.json
│  │  │  │  │     │  │           ├─ target-react_codegen_rnworklets-Debug-1229f62360adca06df4a.json
│  │  │  │  │     │  │           └─ target-react_codegen_safeareacontext-Debug-c254472dad94fda082a2.json
│  │  │  │  │     │  ├─ .ninja_deps
│  │  │  │  │     │  ├─ .ninja_log
│  │  │  │  │     │  ├─ CMakeCache.txt
│  │  │  │  │     │  ├─ CMakeFiles
│  │  │  │  │     │  │  ├─ 3.22.1-g37088a8
│  │  │  │  │     │  │  │  ├─ CMakeCCompiler.cmake
│  │  │  │  │     │  │  │  ├─ CMakeCXXCompiler.cmake
│  │  │  │  │     │  │  │  ├─ CMakeDetermineCompilerABI_C.bin
│  │  │  │  │     │  │  │  ├─ CMakeDetermineCompilerABI_CXX.bin
│  │  │  │  │     │  │  │  ├─ CMakeSystem.cmake
│  │  │  │  │     │  │  │  ├─ CompilerIdC
│  │  │  │  │     │  │  │  │  ├─ CMakeCCompilerId.c
│  │  │  │  │     │  │  │  │  ├─ CMakeCCompilerId.o
│  │  │  │  │     │  │  │  │  └─ tmp
│  │  │  │  │     │  │  │  └─ CompilerIdCXX
│  │  │  │  │     │  │  │     ├─ CMakeCXXCompilerId.cpp
│  │  │  │  │     │  │  │     ├─ CMakeCXXCompilerId.o
│  │  │  │  │     │  │  │     └─ tmp
│  │  │  │  │     │  │  ├─ CMakeTmp
│  │  │  │  │     │  │  ├─ TargetDirectories.txt
│  │  │  │  │     │  │  ├─ VerifyGlobs.cmake
│  │  │  │  │     │  │  ├─ _CMakeLTOTest-CXX
│  │  │  │  │     │  │  │  ├─ bin
│  │  │  │  │     │  │  │  │  ├─ .ninja_deps
│  │  │  │  │     │  │  │  │  ├─ .ninja_log
│  │  │  │  │     │  │  │  │  ├─ CMakeCache.txt
│  │  │  │  │     │  │  │  │  ├─ CMakeFiles
│  │  │  │  │     │  │  │  │  │  ├─ TargetDirectories.txt
│  │  │  │  │     │  │  │  │  │  ├─ boo.dir
│  │  │  │  │     │  │  │  │  │  │  └─ main.cpp.o
│  │  │  │  │     │  │  │  │  │  ├─ cmake.check_cache
│  │  │  │  │     │  │  │  │  │  ├─ foo.dir
│  │  │  │  │     │  │  │  │  │  │  └─ foo.cpp.o
│  │  │  │  │     │  │  │  │  │  └─ rules.ninja
│  │  │  │  │     │  │  │  │  ├─ build.ninja
│  │  │  │  │     │  │  │  │  ├─ cmake_install.cmake
│  │  │  │  │     │  │  │  │  └─ libfoo.a
│  │  │  │  │     │  │  │  └─ src
│  │  │  │  │     │  │  │     ├─ CMakeLists.txt
│  │  │  │  │     │  │  │     ├─ foo.cpp
│  │  │  │  │     │  │  │     └─ main.cpp
│  │  │  │  │     │  │  ├─ appmodules.dir
│  │  │  │  │     │  │  │  ├─ OnLoad.cpp.o
│  │  │  │  │     │  │  │  └─ Users
│  │  │  │  │     │  │  │     └─ mohamed
│  │  │  │  │     │  │  │        └─ rohwinbghit
│  │  │  │  │     │  │  │           └─ frontend-mobile
│  │  │  │  │     │  │  │              └─ android
│  │  │  │  │     │  │  │                 └─ app
│  │  │  │  │     │  │  ├─ cmake.check_cache
│  │  │  │  │     │  │  ├─ cmake.verify_globs
│  │  │  │  │     │  │  └─ rules.ninja
│  │  │  │  │     │  ├─ additional_project_files.txt
│  │  │  │  │     │  ├─ android_gradle_build.json
│  │  │  │  │     │  ├─ android_gradle_build_mini.json
│  │  │  │  │     │  ├─ build.ninja
│  │  │  │  │     │  ├─ build_file_index.txt
│  │  │  │  │     │  ├─ cmake_install.cmake
│  │  │  │  │     │  ├─ compile_commands.json
│  │  │  │  │     │  ├─ compile_commands.json.bin
│  │  │  │  │     │  ├─ configure_fingerprint.bin
│  │  │  │  │     │  ├─ metadata_generation_command.txt
│  │  │  │  │     │  ├─ prefab_config.json
│  │  │  │  │     │  └─ symbol_folder_index.txt
│  │  │  │  │     ├─ hash_key.txt
│  │  │  │  │     └─ prefab
│  │  │  │  │        ├─ arm64-v8a
│  │  │  │  │        │  └─ prefab
│  │  │  │  │        │     └─ lib
│  │  │  │  │        │        └─ aarch64-linux-android
│  │  │  │  │        │           └─ cmake
│  │  │  │  │        │              ├─ ReactAndroid
│  │  │  │  │        │              │  ├─ ReactAndroidConfig.cmake
│  │  │  │  │        │              │  └─ ReactAndroidConfigVersion.cmake
│  │  │  │  │        │              ├─ fbjni
│  │  │  │  │        │              │  ├─ fbjniConfig.cmake
│  │  │  │  │        │              │  └─ fbjniConfigVersion.cmake
│  │  │  │  │        │              ├─ hermes-engine
│  │  │  │  │        │              │  ├─ hermes-engineConfig.cmake
│  │  │  │  │        │              │  └─ hermes-engineConfigVersion.cmake
│  │  │  │  │        │              ├─ react-native-reanimated
│  │  │  │  │        │              │  ├─ react-native-reanimatedConfig.cmake
│  │  │  │  │        │              │  └─ react-native-reanimatedConfigVersion.cmake
│  │  │  │  │        │              └─ react-native-worklets
│  │  │  │  │        │                 ├─ react-native-workletsConfig.cmake
│  │  │  │  │        │                 └─ react-native-workletsConfigVersion.cmake
│  │  │  │  │        └─ armeabi-v7a
│  │  │  │  │           └─ prefab
│  │  │  │  │              └─ lib
│  │  │  │  │                 └─ arm-linux-androideabi
│  │  │  │  │                    └─ cmake
│  │  │  │  │                       ├─ ReactAndroid
│  │  │  │  │                       │  ├─ ReactAndroidConfig.cmake
│  │  │  │  │                       │  └─ ReactAndroidConfigVersion.cmake
│  │  │  │  │                       ├─ fbjni
│  │  │  │  │                       │  ├─ fbjniConfig.cmake
│  │  │  │  │                       │  └─ fbjniConfigVersion.cmake
│  │  │  │  │                       ├─ hermes-engine
│  │  │  │  │                       │  ├─ hermes-engineConfig.cmake
│  │  │  │  │                       │  └─ hermes-engineConfigVersion.cmake
│  │  │  │  │                       ├─ react-native-reanimated
│  │  │  │  │                       │  ├─ react-native-reanimatedConfig.cmake
│  │  │  │  │                       │  └─ react-native-reanimatedConfigVersion.cmake
│  │  │  │  │                       └─ react-native-worklets
│  │  │  │  │                          ├─ react-native-workletsConfig.cmake
│  │  │  │  │                          └─ react-native-workletsConfigVersion.cmake
│  │  │  │  └─ tools
│  │  │  │     └─ debug
│  │  │  │        ├─ arm64-v8a
│  │  │  │        │  └─ compile_commands.json
│  │  │  │        └─ armeabi-v7a
│  │  │  │           └─ compile_commands.json
│  │  │  ├─ build.gradle
│  │  │  ├─ debug.keystore
│  │  │  ├─ proguard-rules.pro
│  │  │  └─ src
│  │  │     ├─ debug
│  │  │     │  └─ AndroidManifest.xml
│  │  │     ├─ debugOptimized
│  │  │     │  └─ AndroidManifest.xml
│  │  │     └─ main
│  │  │        ├─ AndroidManifest.xml
│  │  │        ├─ java
│  │  │        │  └─ com
│  │  │        │     └─ anonymous
│  │  │        │        └─ rohwinbghitmobile
│  │  │        │           ├─ MainActivity.kt
│  │  │        │           └─ MainApplication.kt
│  │  │        └─ res
│  │  │           ├─ drawable
│  │  │           │  ├─ ic_launcher_background.xml
│  │  │           │  └─ rn_edit_text_material.xml
│  │  │           ├─ drawable-hdpi
│  │  │           │  └─ splashscreen_logo.png
│  │  │           ├─ drawable-mdpi
│  │  │           │  └─ splashscreen_logo.png
│  │  │           ├─ drawable-xhdpi
│  │  │           │  └─ splashscreen_logo.png
│  │  │           ├─ drawable-xxhdpi
│  │  │           │  └─ splashscreen_logo.png
│  │  │           ├─ drawable-xxxhdpi
│  │  │           │  └─ splashscreen_logo.png
│  │  │           ├─ mipmap-anydpi-v26
│  │  │           │  ├─ ic_launcher.xml
│  │  │           │  └─ ic_launcher_round.xml
│  │  │           ├─ mipmap-hdpi
│  │  │           │  ├─ ic_launcher.webp
│  │  │           │  ├─ ic_launcher_foreground.webp
│  │  │           │  └─ ic_launcher_round.webp
│  │  │           ├─ mipmap-mdpi
│  │  │           │  ├─ ic_launcher.webp
│  │  │           │  ├─ ic_launcher_foreground.webp
│  │  │           │  └─ ic_launcher_round.webp
│  │  │           ├─ mipmap-xhdpi
│  │  │           │  ├─ ic_launcher.webp
│  │  │           │  ├─ ic_launcher_foreground.webp
│  │  │           │  └─ ic_launcher_round.webp
│  │  │           ├─ mipmap-xxhdpi
│  │  │           │  ├─ ic_launcher.webp
│  │  │           │  ├─ ic_launcher_foreground.webp
│  │  │           │  └─ ic_launcher_round.webp
│  │  │           ├─ mipmap-xxxhdpi
│  │  │           │  ├─ ic_launcher.webp
│  │  │           │  ├─ ic_launcher_foreground.webp
│  │  │           │  └─ ic_launcher_round.webp
│  │  │           ├─ values
│  │  │           │  ├─ colors.xml
│  │  │           │  ├─ strings.xml
│  │  │           │  └─ styles.xml
│  │  │           └─ values-night
│  │  │              └─ colors.xml
│  │  ├─ build.gradle
│  │  ├─ gradle
│  │  │  └─ wrapper
│  │  │     ├─ gradle-wrapper.jar
│  │  │     └─ gradle-wrapper.properties
│  │  ├─ gradle.properties
│  │  ├─ gradlew
│  │  ├─ gradlew.bat
│  │  ├─ sentry.properties
│  │  └─ settings.gradle
│  ├─ app.json
│  ├─ assets
│  │  ├─ adaptive-icon.png
│  │  ├─ app_icon_premium.png
│  │  ├─ brand
│  │  │  └─ app_icon.png
│  │  ├─ favicon.png
│  │  ├─ icon.png
│  │  └─ splash-icon.png
│  ├─ babel.config.js
│  ├─ design-system.html
│  ├─ eas.json
│  ├─ ios
│  │  ├─ Podfile
│  │  ├─ Podfile.properties.json
│  │  ├─ RohWinBghit
│  │  │  ├─ AppDelegate.swift
│  │  │  ├─ Images.xcassets
│  │  │  │  ├─ AppIcon.appiconset
│  │  │  │  │  ├─ App-Icon-1024x1024@1x.png
│  │  │  │  │  └─ Contents.json
│  │  │  │  ├─ Contents.json
│  │  │  │  ├─ SplashScreenBackground.colorset
│  │  │  │  │  └─ Contents.json
│  │  │  │  └─ SplashScreenLegacy.imageset
│  │  │  │     ├─ Contents.json
│  │  │  │     ├─ image.png
│  │  │  │     ├─ image@2x.png
│  │  │  │     └─ image@3x.png
│  │  │  ├─ Info.plist
│  │  │  ├─ RohWinBghit-Bridging-Header.h
│  │  │  ├─ RohWinBghit.entitlements
│  │  │  ├─ SplashScreen.storyboard
│  │  │  └─ Supporting
│  │  │     └─ Expo.plist
│  │  ├─ RohWinBghit.xcodeproj
│  │  │  ├─ project.pbxproj
│  │  │  ├─ project.xcworkspace
│  │  │  │  ├─ contents.xcworkspacedata
│  │  │  │  └─ xcshareddata
│  │  │  │     └─ IDEWorkspaceChecks.plist
│  │  │  └─ xcshareddata
│  │  │     └─ xcschemes
│  │  │        └─ RohWinBghit.xcscheme
│  │  └─ sentry.properties
│  ├─ metro.config.js
│  ├─ package-lock.json
│  ├─ package.json
│  ├─ plugins
│  │  └─ withMapboxGradle.js
│  ├─ src
│  │  ├─ App.tsx
│  │  ├─ Image
│  │  │  ├─ .localized
│  │  │  ├─ background.png
│  │  │  ├─ driver_icon.jpg
│  │  │  ├─ full_page_zellige_background_image.png
│  │  │  ├─ pasenger_icon.jpg
│  │  │  └─ zellige_icons
│  │  │     ├─ dashboard.png
│  │  │     ├─ home.png
│  │  │     ├─ marker.png
│  │  │     ├─ message.png
│  │  │     ├─ profile.png
│  │  │     ├─ publish.png
│  │  │     ├─ search.png
│  │  │     ├─ trips.png
│  │  │     ├─ user.png
│  │  │     └─ vehicles.png
│  │  ├─ components
│  │  │  ├─ LivenessRecorder.tsx
│  │  │  ├─ cards
│  │  │  │  └─ TripCardV2.tsx
│  │  │  ├─ common
│  │  │  │  ├─ BlurBox.tsx
│  │  │  │  ├─ Button.tsx
│  │  │  │  ├─ Container.tsx
│  │  │  │  ├─ ErrorBoundary.tsx
│  │  │  │  ├─ Input.tsx
│  │  │  │  ├─ LocationSearchInput.tsx
│  │  │  │  ├─ MapView.native.tsx
│  │  │  │  ├─ MapView.tsx
│  │  │  │  ├─ RatingModal.tsx
│  │  │  │  ├─ States.tsx
│  │  │  │  └─ Typography.tsx
│  │  │  ├─ datetime
│  │  │  │  ├─ CalendarPicker.tsx
│  │  │  │  └─ TimePicker.tsx
│  │  │  ├─ index.ts
│  │  │  ├─ navigation
│  │  │  │  └─ BottomNav.tsx
│  │  │  ├─ shared
│  │  │  │  ├─ VerificationBanner.tsx
│  │  │  │  └─ VerificationModal.tsx
│  │  │  ├─ trips
│  │  │  │  └─ TripCard.tsx
│  │  │  └─ ui
│  │  │     ├─ Button.tsx
│  │  │     ├─ Card.tsx
│  │  │     ├─ Input.tsx
│  │  │     └─ Modal.tsx
│  │  ├─ constants
│  │  │  ├─ config.ts
│  │  │  ├─ fonts.ts
│  │  │  ├─ theme.ts
│  │  │  └─ wilayas.ts
│  │  ├─ context
│  │  │  └─ ThemeContext.tsx
│  │  ├─ data
│  │  │  └─ algerianCities.ts
│  │  ├─ hooks
│  │  │  ├─ useBookingNotifications.ts
│  │  │  ├─ useDriverSession.ts
│  │  │  ├─ useGeocoder.ts
│  │  │  ├─ useHaptics.ts
│  │  │  ├─ usePassengerRide.ts
│  │  │  ├─ usePushNotifications.ts
│  │  │  ├─ useRideMatching.ts
│  │  │  ├─ useSocket.ts
│  │  │  ├─ useVerification.ts
│  │  │  ├─ useVerificationV2.ts
│  │  │  ├─ useWaypoints.ts
│  │  │  └─ useWebSocket.ts
│  │  ├─ navigation
│  │  │  ├─ AppNavigator.tsx
│  │  │  ├─ AuthStack.tsx
│  │  │  ├─ DriverStack.tsx
│  │  │  ├─ DriverTabs.tsx
│  │  │  ├─ PassengerStack.tsx
│  │  │  ├─ PassengerTabs.tsx
│  │  │  └─ VerificationStack.tsx
│  │  ├─ screens
│  │  │  ├─ ChatDetailScreen.tsx
│  │  │  ├─ SplashScreen.tsx
│  │  │  ├─ UnauthorizedScreen.tsx
│  │  │  ├─ auth
│  │  │  │  ├─ AuthFlowScreen.tsx
│  │  │  │  └─ steps
│  │  │  │     ├─ OnboardingStep.tsx
│  │  │  │     ├─ OtpStep.tsx
│  │  │  │     ├─ PhoneStep.tsx
│  │  │  │     ├─ ProfileStep.tsx
│  │  │  │     ├─ RoleStep.tsx
│  │  │  │     ├─ SuccessStep.tsx
│  │  │  │     └─ types.ts
│  │  │  ├─ driver
│  │  │  │  ├─ AddVehicleScreen.tsx
│  │  │  │  ├─ DriverDashboardScreen.tsx
│  │  │  │  ├─ DriverDocumentsScreen.tsx
│  │  │  │  ├─ DriverTripsScreen.tsx
│  │  │  │  ├─ DriverVehiclesScreen.tsx
│  │  │  │  ├─ DriverWalletScreen.tsx
│  │  │  │  ├─ EarningsScreen.tsx
│  │  │  │  ├─ EditVehicleScreen.tsx
│  │  │  │  ├─ MessagesScreen.tsx
│  │  │  │  ├─ ProfileScreen.tsx
│  │  │  │  ├─ PublishTripScreen.tsx
│  │  │  │  ├─ TechnicalVerificationScreen.tsx
│  │  │  │  ├─ TripManageScreen.tsx
│  │  │  │  └─ TripRequestsScreen.tsx
│  │  │  ├─ passenger
│  │  │  │  ├─ BookingScreen.tsx
│  │  │  │  ├─ CreateTripRequestScreen.tsx
│  │  │  │  ├─ HomeScreen.tsx
│  │  │  │  ├─ MessagesScreen.tsx
│  │  │  │  ├─ PassengerHomeScreen.tsx
│  │  │  │  ├─ ProfileScreen.tsx
│  │  │  │  ├─ SearchResultsScreen.tsx
│  │  │  │  ├─ SearchScreen.tsx
│  │  │  │  ├─ TicketScreen.tsx
│  │  │  │  ├─ TripDetailsScreen.tsx
│  │  │  │  └─ TripsScreen.tsx
│  │  │  └─ verification
│  │  │     ├─ FaceCaptureScreen.tsx
│  │  │     ├─ FaceCaptureScreen.tsx.bak
│  │  │     ├─ IDCardCaptureScreen.tsx
│  │  │     ├─ IDCardCaptureScreen.tsx.bak
│  │  │     ├─ LivenessCaptureScreen.tsx
│  │  │     ├─ VerificationIntroScreen.tsx
│  │  │     ├─ VerificationPendingScreen.tsx
│  │  │     └─ VerificationRejectedScreen.tsx
│  │  ├─ services
│  │  │  ├─ api.ts
│  │  │  ├─ auth.service.ts
│  │  │  ├─ bookings.service.ts
│  │  │  ├─ driver.service.ts
│  │  │  ├─ fare.service.ts
│  │  │  ├─ http.ts
│  │  │  ├─ mapbox.ts
│  │  │  ├─ public.service.ts
│  │  │  ├─ trips.service.ts
│  │  │  └─ user.service.ts
│  │  ├─ store
│  │  │  ├─ authStore.ts
│  │  │  ├─ rideStore.ts
│  │  │  └─ userStore.ts
│  │  ├─ theme
│  │  │  ├─ colors.ts
│  │  │  ├─ index.ts
│  │  │  ├─ radius.ts
│  │  │  ├─ shadows.ts
│  │  │  ├─ spacing.ts
│  │  │  └─ typography.ts
│  │  ├─ types
│  │  │  └─ index.ts
│  │  └─ utils
│  │     ├─ date.ts
│  │     └─ extractWilaya.ts
│  ├─ tsconfig.json
│  └─ web
│     └─ index.html
├─ frontend-web
│  ├─ apply-dark-mode.cjs
│  ├─ index.html
│  ├─ package-lock.json
│  ├─ package.json
│  ├─ postcss.config.js
│  ├─ src
│  │  ├─ App.tsx
│  │  ├─ Image
│  │  │  ├─ .localized
│  │  │  ├─ full_page_zellige_background_image.png
│  │  │  └─ maqam_echahid_zellige_pattern.png
│  │  ├─ components
│  │  │  ├─ admin
│  │  │  │  └─ AdminComponents.tsx
│  │  │  ├─ chat
│  │  │  │  └─ ChatInterface.tsx
│  │  │  ├─ common
│  │  │  │  ├─ Avatar.tsx
│  │  │  │  ├─ Badge.tsx
│  │  │  │  ├─ Button.tsx
│  │  │  │  ├─ Card.tsx
│  │  │  │  ├─ ConfirmModal.tsx
│  │  │  │  ├─ EmptyState.tsx
│  │  │  │  ├─ ErrorState.tsx
│  │  │  │  ├─ FiltersSidebar.tsx
│  │  │  │  ├─ Input.tsx
│  │  │  │  ├─ LoadingSpinner.tsx
│  │  │  │  ├─ ProtectedRoute.tsx
│  │  │  │  ├─ ReviewModal.tsx
│  │  │  │  ├─ SearchForm.tsx
│  │  │  │  ├─ Skeleton.tsx
│  │  │  │  ├─ ThemeToggle.tsx
│  │  │  │  └─ TrustBadges.tsx
│  │  │  ├─ layout
│  │  │  │  ├─ AdminLayout.tsx
│  │  │  │  ├─ DriverLayout.tsx
│  │  │  │  └─ PassengerLayout.tsx
│  │  │  ├─ trips
│  │  │  │  ├─ TripCard.tsx
│  │  │  │  └─ TripMap.tsx
│  │  │  └─ ui
│  │  │     ├─ Button.tsx
│  │  │     ├─ Input.tsx
│  │  │     └─ tokens.ts
│  │  ├─ constants
│  │  │  ├─ designTokens.ts
│  │  │  ├─ wilayaCoords.ts
│  │  │  └─ wilayas.ts
│  │  ├─ index.css
│  │  ├─ main.tsx
│  │  ├─ pages
│  │  │  ├─ Home.tsx
│  │  │  ├─ MapSearch.tsx
│  │  │  ├─ NotFound.tsx
│  │  │  ├─ admin
│  │  │  │  ├─ AdminSettings.tsx
│  │  │  │  ├─ BookingsManagement.tsx
│  │  │  │  ├─ Dashboard.tsx
│  │  │  │  ├─ DriversManagement.tsx
│  │  │  │  ├─ PaymentsManagement.tsx
│  │  │  │  ├─ TripsMonitoring.tsx
│  │  │  │  ├─ UsersManagement.tsx
│  │  │  │  └─ VehiclesVerification.tsx
│  │  │  ├─ auth
│  │  │  │  ├─ Auth.tsx
│  │  │  │  ├─ ForgotPassword.tsx
│  │  │  │  └─ ResetPassword.tsx
│  │  │  ├─ booking
│  │  │  │  ├─ Checkout.tsx
│  │  │  │  └─ Confirmation.tsx
│  │  │  ├─ chat
│  │  │  │  ├─ Chat.tsx
│  │  │  │  └─ Inbox.tsx
│  │  │  ├─ driver
│  │  │  │  ├─ DriverDashboard.tsx
│  │  │  │  ├─ History.tsx
│  │  │  │  ├─ MyTrips.tsx
│  │  │  │  ├─ MyVehicles.tsx
│  │  │  │  ├─ PublishTrip.tsx
│  │  │  │  ├─ Settings.tsx
│  │  │  │  ├─ TripManagement.tsx
│  │  │  │  ├─ Verification.tsx
│  │  │  │  └─ Wallet.tsx
│  │  │  ├─ passenger
│  │  │  │  ├─ MyBookings.tsx
│  │  │  │  ├─ PastTrips.tsx
│  │  │  │  ├─ Payments.tsx
│  │  │  │  ├─ Profile.tsx
│  │  │  │  └─ SearchTrips.tsx
│  │  │  └─ trips
│  │  │     ├─ Details.tsx
│  │  │     ├─ Results.tsx
│  │  │     └─ Search.tsx
│  │  ├─ services
│  │  │  └─ api.ts
│  │  ├─ store
│  │  │  ├─ authStore.ts
│  │  │  └─ themeStore.ts
│  │  ├─ types
│  │  │  └─ index.ts
│  │  ├─ utils
│  │  │  ├─ cn.ts
│  │  │  ├─ dateUtil.ts
│  │  │  └─ media.ts
│  │  └─ vite-env.d.ts
│  ├─ tailwind.config.js
│  ├─ tsconfig.json
│  ├─ tsconfig.node.json
│  └─ vite.config.ts
└─ pyrightconfig.json

```