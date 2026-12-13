# StagePass — Event Ticket Booking System

[![CI/CD Pipeline](https://github.com/tejasbv46/event-ticket-booking-system/actions/workflows/ci.yml/badge.svg)](https://github.com/tejasbv46/event-ticket-booking-system/actions/workflows/ci.yml)

**Live Demo:** [https://event-ticket-booking-system-brown-one.vercel.app/](https://event-ticket-booking-system-brown-one.vercel.app/) (Frontend SPA + Express API `/api/*` on Vercel + Neon Serverless PostgreSQL)  
**API Health Check:** [https://event-ticket-booking-system-brown-one.vercel.app/api/health](https://event-ticket-booking-system-brown-one.vercel.app/api/health)

A full-stack **Event Ticket Booking System** built using strict **Test-Driven Development (TDD)**, clean layered architecture, PostgreSQL row-level locking, and a responsive React 19 single-page application.

---

## Features

- **Authentication & Role-Based Access Control (RBAC)**
  - User registration (`USER` role strictly enforced on public signup) and login with `bcrypt` password hashing and `JWT` access tokens.
  - Protected backend endpoints via `authenticate` and `authorize('ADMIN')` middleware.
  - Idempotent `prisma/seed.ts` script to provision the initial `ADMIN` account from environment variables.
- **Event Management**
  - Admin-only creation, updates, deletion (protected against deleting events with existing bookings), and atomic seat additions (`POST /api/events/:id/add-seats`).
  - Unique `eventCode` enforcement (normalized & indexed in PostgreSQL).
  - Authenticated upcoming-events listing and multi-criteria search (`name`, `venue`, `category`, keyword `q`, date range, and price range).
- **Simulated Indian Payment Checkout (`Demo Only`)**
  - Dedicated responsive `/checkout` experience supporting **UPI** (demo QR + `stagepass.demo@okaxis` ID + `GPay` / `PhonePe` / `Paytm` / `BHIM` quick apps with an explicit non-payment-QR warning), **Credit/Debit Card** (client-side formatting & validation strictly stripping raw card numbers, CVV, and expiry before network calls — sending only `cardholderName`, `cardBrand`, and `last4`), and **Net Banking** (popular Indian banks + interactive **Demo Bank Authorization** screen).
  - Server-controlled mock workflow (`/api/payments/attempts`, `/api/payments/:id/confirm`, `/api/payments/me`, `/api/payments/:id`): never trusts frontend payment status or totals, enforces per-user idempotency keys, validates seats under PostgreSQL `SELECT ... FOR UPDATE`, executes simulated processing delay (`MOCK_PAYMENT_DELAY_MS`), creates the confirmed booking + digital QR tickets atomically on `SUCCESS`, and ensures failed/declined payments leave seats untouched with zero tickets generated.
  - Updated **My Bookings** (`/bookings`) with Booking ID, payment method, payment status badge, mock transaction reference (`TXN-DEMO-...`), INR amount, digital ticket access, and a **Payment Attempts Log (Simulated)** table.
- **Transactional Ticket Booking & Cancellation**
  - Whole-number ticket validation (`>= 1`, `<= availableSeats`), past-event booking prevention, and booking-time `totalPrice` snapshots in **INR (`₹`)** using `Decimal(10, 2)` and Indian locale formatting (`en-IN`, `INR`).
  - Concurrent overselling protection using PostgreSQL transactions (`ReadCommitted`) and `SELECT ... FOR UPDATE` row-level locks.
  - Owner-only booking cancellation prior to event start time, preserving cancelled records (`status = CANCELLED`, `cancelledAt`), atomically restoring seats, invalidating associated `ACTIVE` QR tickets, and blocking cancellation (`409`) if any ticket has already been `USED`.
- **Organizer Analytics Dashboard (`ADMIN` Only)**
  - Real-time PostgreSQL aggregations inside `RepeatableRead` transactions (`overview`, `revenue`, `events`, `bookings`) using booking-time price snapshots.
  - Clearly distinguishes **Gross Booking Value** from **Net Confirmed Booking Value** (excluding cancelled bookings; not representing settled cash payments).
  - Interactive date-range and daily/monthly granularity filters, 6 INR KPI cards, Revenue Over Time chart, Tickets Sold Per Event, Most Popular Events ranking, Confirmed vs. Cancelled booking breakdown, and Event Capacity Utilization bars.
- **QR-Based Digital Ticket Generation & Admin Verification**
  - Generates one cryptographically secure random token (`crypto.randomBytes(32)`) per purchased ticket inside the booking transaction; stores **only** `SHA-256` `tokenHash` in PostgreSQL and never exposes hashes to the frontend.
  - Owner-only **My Digital Tickets** (`/tickets`) view with individual `TKT-...` passes, `QRCodeSVG` rendering, status filters (`ACTIVE`, `USED`, `INVALIDATED`), and rate-limited + audit-logged owner token reissue (`POST /api/tickets/:id/reissue`).
  - Admin-only **QR Verification Scanner** (`/admin/scanner`) using browser camera (`html5-qrcode`) with manual token fallback, configurable check-in window (`6h` before to `24h` after `dateTime`), `SELECT ... FOR UPDATE` concurrency protection against duplicate check-ins, and live **Ticket Verification History** table.
- **Responsive React 19 SPA**
  - Dedicated views for Registration, Login, Events Dashboard (bespoke event posters, quick category filter pills, multi-criteria search), Event Details (hero poster banner, metadata card, BookMyShow-style `− 1 +` ticket stepper), Simulated Indian Checkout (`/checkout`), My Bookings, My Digital Tickets, Admin Dashboard & Analytics, Admin QR Scanner, and Create/Edit Event form.
  - Live total calculation, disabled controls for sold-out or already-started events, confirmation dialogs, toast notifications, loading/empty/error states, and mobile navigation.

---

## Technology Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router v7, Axios, React Hook Form, Zod, Lucide React, `qrcode.react`, `html5-qrcode`
- **Backend**: Node.js, TypeScript, Express 5, Zod, `bcrypt`, `jsonwebtoken`, `helmet`, `express-rate-limit`
- **Database**: PostgreSQL 18, Prisma ORM 6
- **Testing**: Vitest, Supertest, React Testing Library, `jsdom`

---

## Architecture

```text
TDD Kata Event Ticket Booking System/
├── backend/
│   ├── prisma/
│   │   ├── migrations/        # Versioned SQL migrations + DB CHECK constraints
│   │   ├── schema.prisma      # User, Event, Booking models + enums
│   │   └── seed.ts            # Idempotent ADMIN account seeder
│   ├── src/
│   │   ├── config/            # Zod env validation & Prisma client singleton
│   │   ├── controllers/       # Thin HTTP handlers
│   │   ├── middleware/        # authenticate, authorize, Zod validate, errorHandler
│   │   ├── routes/            # Express route definitions
│   │   ├── schemas/           # Zod input/query/param validation schemas
│   │   ├── services/          # Domain logic & PostgreSQL transactions
│   │   ├── types/             # DTOs & Express Request augmentations
│   │   ├── utils/             # AppError hierarchy, bcrypt & JWT helpers
│   │   ├── app.ts             # Express app factory (exported for Supertest)
│   │   └── server.ts          # HTTP server entry point
│   └── tests/                 # Unit + PostgreSQL integration test suites
├── frontend/
│   └── src/
│       ├── api/               # Axios client + auth, events, bookings API modules
│       ├── components/        # Reusable cards, modals, filter bar, navbar, route guards
│       ├── context/           # AuthContext & ToastContext
│       ├── pages/             # 7 application pages
│       └── __tests__/         # React Testing Library flow tests
├── docs/screenshots/          # Verified screenshots of the live application
├── prompts/                   # Unmodified AI conversation histories
├── TEST_REPORT.md             # Detailed test execution summary
└── README.md
```

---

## Database Schema

Six relational tables with foreign-key restrictions (`onDelete: Restrict` on domain tables) and PostgreSQL `CHECK` constraints (`available_seats >= 0`, `ticket_price >= 0`, `tickets > 0`, `total_price >= 0`, `payments.tickets > 0`, `payments.amount >= 0`):

- **`users`**: `id` (UUID PK), `name`, `email` (unique), `password_hash`, `role` (`USER` | `ADMIN`), `created_at`, `updated_at`
- **`events`**: `id` (UUID PK), `event_code` (unique), `name`, `venue`, `category`, `date_time`, `ticket_price` (`DECIMAL(10,2)`), `available_seats` (`INT`), `image_url`, `created_at`, `updated_at`
- **`bookings`**: `id` (UUID PK), `user_id` (FK -> `users.id`), `event_id` (FK -> `events.id`), `tickets`, `total_price` (`DECIMAL(10,2)` snapshot), `status` (`CONFIRMED` | `CANCELLED`), `booked_at`, `cancelled_at`
- **`payments`**: `id` (UUID PK), `user_id` (FK -> `users.id`), `event_id` (FK -> `events.id`), `booking_id` (nullable unique FK -> `bookings.id`), `tickets`, `amount` (`DECIMAL(10,2)` server-computed), `currency` (`INR`), `method` (`UPI` | `CARD` | `NET_BANKING`), `status` (`PENDING` | `SUCCESS` | `FAILED`), `transaction_ref` (`TXN-DEMO-...`, unique), `idempotency_key` (`@@unique([user_id, idempotency_key])`), `is_simulated` (`true`), `failure_reason`, `processed_at`, `created_at`, `updated_at`
- **`tickets`**: `id` (UUID PK), `ticket_code` (unique), `booking_id` (FK -> `bookings.id`), `event_id` (FK -> `events.id`), `user_id` (FK -> `users.id`), `token_hash` (unique SHA-256), `status` (`ACTIVE` | `USED` | `INVALIDATED`), `issued_at`, `used_at`, `checked_in_by_id` (FK -> `users.id`), `created_at`, `updated_at`
- **`audit_logs`**: `id` (UUID PK), `action`, `actor_user_id` (FK -> `users.id`), `entity_type`, `entity_id`, `metadata` (`JSONB`), `created_at`

---

## API Endpoints

All `/api/events*` and `/api/bookings*` endpoints require `Authorization: Bearer <token>`.

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health & PostgreSQL connectivity check |
| `POST` | `/api/auth/register` | Public | Register a new `USER` account |
| `POST` | `/api/auth/login` | Public | Authenticate user and return `{ token, user }` |
| `POST` | `/api/events` | `ADMIN` | Create a new event (enforces unique `eventCode`) |
| `GET` | `/api/events` | Authenticated | List all upcoming events ordered chronologically |
| `GET` | `/api/events/search` | Authenticated | Filter by `q`, `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice` |
| `PUT` | `/api/events/:id` | `ADMIN` | Update event details (enforces unique `eventCode`) |
| `DELETE` | `/api/events/:id` | `ADMIN` | Delete an event (rejects with `409` if bookings exist) |
| `POST` | `/api/events/:id/add-seats` | `ADMIN` | Atomically add seats (`{ "seats": 50 }`) |
| `POST` | `/api/events/:id/book` | Authenticated | Book tickets atomically (`{ "tickets": 2 }`) using `SELECT ... FOR UPDATE` |
| `POST` | `/api/payments/attempts` | Authenticated | Create a server-priced simulated payment attempt with idempotency (`UPI` \| `CARD` \| `NET_BANKING`) |
| `POST` | `/api/payments/:id/confirm` | Payment Owner | Process simulated payment (`SUCCESS` \| `FAILED`), confirm booking & issue QR tickets atomically |
| `GET` | `/api/payments/me` | Authenticated | List logged-in user's simulated payment attempts & receipts |
| `GET` | `/api/payments/:id` | Payment Owner | Retrieve a single simulated payment receipt (forbids cross-user access with `403`) |
| `GET` | `/api/bookings/me` | Authenticated | List logged-in user's bookings with event details |
| `POST` | `/api/bookings/:id/cancel` | Booking Owner | Cancel confirmed booking before event start & restore seats (rejects `409` if any ticket is `USED`) |
| `GET` | `/api/tickets/me` | Authenticated | List user's individual digital tickets (omits `tokenHash`) |
| `POST` | `/api/tickets/:id/reissue` | Ticket Owner | Atomically rotate QR token & hash for an `ACTIVE` ticket (rate-limited + audit-logged) |
| `GET` | `/api/admin/analytics/overview` | `ADMIN` | Overview counts & gross vs. net confirmed booking value snapshots |
| `GET` | `/api/admin/analytics/revenue` | `ADMIN` | Daily/monthly revenue time-series with `startDate`/`endDate` filters |
| `GET` | `/api/admin/analytics/events` | `ADMIN` | Per-event sales, capacity utilization %, and popular events ranking |
| `GET` | `/api/admin/analytics/bookings` | `ADMIN` | Confirmed vs. cancelled booking & ticket breakdown |
| `POST` | `/api/admin/tickets/verify` | `ADMIN` | Verify & check in QR token atomically (`FOR UPDATE`, check-in window & concurrency guard) |
| `GET` | `/api/admin/tickets/history` | `ADMIN` | View ticket check-in history with attendee and verifying admin details |

---

## Using the QR Scanner & Check-In Workflow

1. **Booking & Digital Tickets (User)**: Booking `N` seats creates `N` individual `ACTIVE` digital tickets (`TKT-...`). View QR passes on **My Tickets** (`/tickets`); when logging in from another device, click **Reissue QR Pass** to atomically rotate the token and invalidate any previous QR code.
2. **Venue Check-In (Admin)**: Navigate to **Scanner** (`/admin/scanner`) as an `ADMIN`, click **Start Camera Scanner** (allowing browser camera permission) or enter a token in **Manual Token Verification**.
3. **Validity & Concurrency**: Check-in is allowed from `TICKET_CHECKIN_EARLY_HOURS` (default `6` hours) before `event.dateTime` until `TICKET_CHECKIN_LATE_HOURS` (default `24` hours) after `event.dateTime`. Concurrent scans use PostgreSQL `FOR UPDATE` row locking so only the first scan returns `SUCCESS` (`200`) and duplicates receive `ALREADY_USED` (`409`).

---

## Local Setup & Execution Instructions

### Prerequisites
- Node.js `v20+` (verified on `v24.6.0`) and npm (`v11+`)
- PostgreSQL (`v16+` / verified on `v18.4`)

### 1. Create PostgreSQL Databases

```powershell
psql -h localhost -U postgres -c "CREATE DATABASE event_booking_dev;"
psql -h localhost -U postgres -c "CREATE DATABASE event_booking_test;"
```

### 2. Configure Environment Variables

Copy the example environment files and replace placeholders with your local credentials:

```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

Key variables in `backend/.env`:
- `DATABASE_URL` & `TEST_DATABASE_URL` (PostgreSQL connection strings)
- `JWT_SECRET` (minimum 16 characters; use a strong random secret)
- `CLIENT_ORIGIN` (`http://localhost:5173` for Vite dev server)
- `MOCK_PAYMENT_DELAY_MS` (simulated checkout processing delay in ms, default `500`)
- `AUTH_RATE_LIMIT_WINDOW_MS` / `AUTH_RATE_LIMIT_MAX` & `PAYMENT_RATE_LIMIT_WINDOW_MS` / `PAYMENT_RATE_LIMIT_MAX` (rate limiting for auth and mock payment endpoints)
- `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (used by `prisma/seed.ts`)

### 3. Backend Setup & Startup

```powershell
cd backend
npm install
npx prisma generate
npx prisma migrate deploy
npm run prisma:migrate:test
npm run prisma:seed
npm run dev
```

Backend runs at `http://localhost:5000`. For production: `npm run build` then `npm start`.

### 4. Frontend Setup & Startup

```powershell
cd frontend
npm install
npm run dev
```

Frontend runs at `http://localhost:5173`. For production: `npm run build` then `npm run preview`.

---

## Docker Compose Setup (One-Command Stack)

Run PostgreSQL 16, the Express + Prisma backend (with automatic `prisma migrate deploy` & seeding), and the Nginx-served React frontend in containers:

```powershell
docker compose up --build
```

- **Frontend SPA**: `http://localhost:4173` (Nginx proxies `/api/*` directly to `backend:5000`; override via `FRONTEND_PORT`)
- **Backend API**: `http://localhost:5000/api/health`
- **Seeded Docker Admin**: `admin@eventbooking.local` / `ChangeMe123!` (override via `ADMIN_EMAIL` / `ADMIN_PASSWORD`)

Stop containers (`-v` also resets the `pgdata` volume):

```powershell
docker compose down
```

---

## Testing Instructions & Results

Run the full backend suite (real PostgreSQL `event_booking_test`) and frontend suite (`jsdom` + React Testing Library):

```powershell
# Backend (108/108 tests passing)
cd backend
npm test

# Frontend (27/27 tests passing)
cd frontend
npm test
```

See [TEST_REPORT.md](TEST_REPORT.md) for the complete test matrix (`135/135` total tests passing).

---

## CI/CD Pipeline

Automated via GitHub Actions ([.github/workflows/ci.yml](.github/workflows/ci.yml)) on every push and pull request to `main`:

- **`backend-ci`**: Spins up PostgreSQL 16, runs `npm ci`, generates Prisma Client, applies migrations (`prisma migrate deploy`), compiles TypeScript (`npm run build`), runs all 108 unit + PostgreSQL integration tests, and uploads the `backend-dist` artifact.
- **`frontend-ci`**: Runs in parallel to install dependencies (`npm ci`), execute all 27 React Testing Library tests, build the Vite production bundle (`npm run build`), and upload the `frontend-dist` artifact.
- **`cd-delivery-gate`**: Runs after both CI jobs succeed on `main` to verify both packaged release artifacts (`server.js` and `index.html`) for deployment.

---

## Screenshots

### Editorial Homepage (Desktop & Mobile)
![Editorial Homepage Desktop](docs/screenshots/homepage-desktop.png)
![Editorial Homepage Mobile](docs/screenshots/homepage-mobile.png)

### Events Dashboard & Search Filters
![Events Dashboard](docs/screenshots/events-dashboard.png)

### Event Details & Ticket Quantity Stepper
![Event Details Booking Confirmation](docs/screenshots/event-details-booking.png)

### Simulated Indian Payment Checkout (UPI, Card & Net Banking)
![Simulated Indian Checkout](docs/screenshots/checkout-payment.png)

### Digital QR Tickets
![My Digital QR Tickets](docs/screenshots/my-tickets-qr.png)

### My Bookings, Payment History & Mobile Layout
![My Bookings](docs/screenshots/my-bookings.png)
![Mobile My Bookings](docs/screenshots/mobile-bookings.png)

### Admin Control Center & Organizer Analytics
![Admin Dashboard](docs/screenshots/admin-dashboard.png)

### Admin QR Ticket Verification Scanner
![Admin QR Scanner](docs/screenshots/admin-scanner.png)

---

## My AI Usage

### AI Tools Used
- **Google Gemini (Antigravity coding assistant)** — used throughout architecture planning, TDD scaffolding, backend implementation, frontend UI construction, and end-to-end verification.

### Tasks Assisted
- **Architecture & Database Design**: Brainstormed the layered Express structure, Prisma relational schema, `Decimal(10, 2)` booking price snapshots, and PostgreSQL `CHECK` constraints.
- **TDD Implementation**: Generated failing unit and integration tests first (Red), implemented minimal Express services/controllers/middleware (Green), and refactored duplicated logic (e.g., `ensureUniqueEventCode`, `lockEventRow`, `SAFE_USER_SELECT`).
- **Concurrency & Transactions**: Assisted in writing PostgreSQL `SELECT ... FOR UPDATE` transactions and multi-caller `Promise.all` concurrency and rollback tests.
- **Frontend SPA & Testing**: Scaffolded the 7 React 19 pages, Axios interceptors, React Hook Form + Zod forms, Tailwind styling, and React Testing Library tests.

### How Generated Code Was Reviewed and Modified
- **Express 5 Compatibility**: Caught and fixed `req.query` mutation (read-only getter in Express 5) by introducing `req.validatedQuery` in `validate.ts`.
- **TypeScript & Test Selectors**: Added `src/vite-env.d.ts` for `import.meta.env` typing and tightened ambiguous React Testing Library button/text selectors during frontend verification.
- **Responsive Layout Fix**: Visual inspection of the live Events Dashboard screenshot at `1280px` caught horizontal overflow in `SearchFilterBar.tsx`; refactored the grid row to a responsive flex layout and verified zero overflow in the live browser.
- **Security & Rules Verification**: Audited registration (`USER` role forced server-side), booking cancellation ownership (blocking even non-owner `ADMIN` accounts), and `.gitignore` exclusion of `.env` secrets.

### Reflection on AI Impact
Using AI inside a strict **Red → Green → Refactor** loop accelerated boilerplate setup while keeping correctness anchored in real PostgreSQL integration tests and live browser verification. Treating AI output as a draft—and verifying every layer with automated tests, TypeScript checks, and live UI inspection—made the workflow both faster and significantly more reliable.
