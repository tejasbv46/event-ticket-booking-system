# Test Report — Event Ticket Booking System

## Summary

| Suite | Runner | Test Files | Total Tests | Passed | Failed |
| --- | --- | ---: | ---: | ---: | ---: |
| Backend (Unit + Integration) | Vitest + Supertest (PostgreSQL 18) | 21 | 108 | 108 | 0 |
| Frontend (Component + Flow) | Vitest + React Testing Library (`jsdom`) | 9 | 27 | 27 | 0 |
| **Total** | **Vitest** | **30** | **135** | **135** | **0** |

All tests execute without skipped or relaxed assertions. Backend integration tests run sequentially against a dedicated PostgreSQL test database (`event_booking_test`) reset between test cases.

---

## Backend Test Suite (`108/108` Passed)

Command:

```powershell
cd backend
npm test
```

| Test File | Scope | Tests | Result |
| --- | --- | ---: | --- |
| `tests/unit/authUtils.test.ts` | `parseEnv` JWT secret validation, bcrypt salt/hash/compare, JWT sign/verify/tamper/expiry | 7 | Passed |
| `tests/integration/auth.register.test.ts` | `POST /api/auth/register`, forced `USER` role, `passwordHash` omission, case-insensitive `409`, `400` validation | 4 | Passed |
| `tests/integration/auth.login.test.ts` | `POST /api/auth/login`, JWT claims, generic `401` on unknown email or wrong password, `400` validation | 4 | Passed |
| `tests/integration/authenticate.test.ts` | Bearer token extraction, invalid/expired token `401`, deleted-user rejection `401` | 6 | Passed |
| `tests/integration/authorize.test.ts` | `ADMIN` allowance, `USER` rejection (`403`), multi-role check, missing `req.user` (`401`) | 4 | Passed |
| `tests/integration/seed.test.ts` | Idempotent `prisma/seed.ts` admin creation, bcrypt verification, missing-credential guard | 3 | Passed |
| `tests/integration/events.create.test.ts` | `POST /api/events`, `ADMIN` RBAC, duplicate `eventCode` (`409`), payload validation (`400`), optional `imageUrl` validation | 6 | Passed |
| `tests/integration/events.list.test.ts` | `GET /api/events` upcoming-only chronological filtering, empty list, `401` | 3 | Passed |
| `tests/integration/events.search.test.ts` | `GET /api/events/search` by `name`, `venue`, `category`, `q`, date range, price range, invalid range `400` | 5 | Passed |
| `tests/integration/events.update.test.ts` | `PUT /api/events/:id` partial updates, self-code retention, conflicting `eventCode` `409`, UUID/404 | 4 | Passed |
| `tests/integration/events.delete.test.ts` | `DELETE /api/events/:id`, RBAC, UUID/404, `409` rejection when bookings exist | 4 | Passed |
| `tests/integration/events.addSeats.test.ts` | `POST /api/events/:id/add-seats`, atomic increment, concurrent `Promise.all` safety, invalid count `400` | 5 | Passed |
| `tests/integration/bookings.create.test.ts` | `POST /api/events/:id/book`, price snapshot, invalid quantities, insufficient seats `409`, past event `400`, 8-way concurrency test, transaction rollback | 7 | Passed |
| `tests/integration/bookings.me.test.ts` | `GET /api/bookings/me` user isolation, event details inclusion, sensitive field exclusion | 3 | Passed |
| `tests/integration/bookings.cancel.test.ts` | `POST /api/bookings/:id/cancel`, ownership (`403` even for other `ADMIN`), duplicate & concurrent cancel `409`, post-start `400`, seat restoration, rollback | 7 | Passed |
| `tests/integration/admin.analytics.test.ts` | `GET /api/admin/analytics/*`, RBAC (`401`/`403`), empty datasets, gross vs. net booking value snapshots, daily/monthly time series, date-range filtering & invalid date `400`, capacity utilization & popular events | 7 | Passed |
| `tests/integration/tickets.generation.test.ts` | Individual QR ticket generation, SHA-256 `tokenHash`-only storage, mid-transaction rollback, cancellation ticket invalidation, `409` cancel block when `USED`, user-isolated `GET /api/tickets/me`, owner-only reissue + `AuditLog` + `409` for `USED`/`INVALIDATED` + `429` rate limiting | 8 | Passed |
| `tests/integration/admin.tickets.verify.test.ts` | `POST /api/admin/tickets/verify` & `GET /api/admin/tickets/history`, `ADMIN` RBAC, `SUCCESS` (`200`), `ALREADY_USED` (`409`), `CANCELLED` (`409`), `NOT_FOUND` (`404`), reissued old-token rejection, configurable `6h`-before to `24h`-after window, 5-way concurrent scan protection, check-in history + `AuditLog` | 6 | Passed |
| `tests/integration/payments.checkout.test.ts` | `POST /api/payments/attempts`, `POST /api/payments/:id/confirm`, `GET /api/payments/me`, `GET /api/payments/:id`: UPI/Card/Net Banking mock payments, failed decline (`402`) leaving seats & tickets untouched, duplicate/idempotent submission protection, concurrent insufficient seats (`409`), strict non-persistence of raw card/CVV/client flags, `401`/`403` isolation, full mid-transaction rollback on ticket error | 7 | Passed |
| `tests/integration/security.headers-ratelimit.test.ts` | `helmet` security headers (`X-Content-Type-Options`, `X-Frame-Options`, `X-Powered-By` omission), IP rate limiting (`429`) on `/api/auth/login` & `/api/auth/register`, and user-isolated rate limiting (`429`) on `/api/payments/*` | 3 | Passed |
| `tests/integration/production.cors-proxy.test.ts` | Multi-origin `CLIENT_ORIGIN` parsing (`parseAllowedOrigins`), trailing slash normalization, wildcard filtering, Express `trust proxy` (`1` hop) + `X-Forwarded-For` rate-limiter validation, unlisted origin blocking, and default serverless `src/index.ts` export | 5 | Passed |

---

## Frontend Test Suite (`27/27` Passed)

Command:

```powershell
cd frontend
npm test
```

| Test File | Scope | Tests | Result |
| --- | --- | ---: | --- |
| `src/__tests__/format.test.ts` | INR (`en-IN`) formatting (`₹0.00`, `₹499.00`, `₹1,499.50`), Indian lakh grouping (`₹1,50,000.00`), no USD symbols | 3 | Passed |
| `src/__tests__/auth.test.tsx` | Unauthenticated `/events` redirect to `/login`, registration flow, USER login & hidden Admin link, error banner, `/admin` guard for `USER` | 5 | Passed |
| `src/__tests__/eventsAndBooking.test.tsx` | Upcoming event cards in INR, disabled Book on sold-out/started events, search & INR price filter labels (`₹`), BookingModal total & seat update, MyBookings cancellation, EventDetails stepper & poster banner, category pill filtering | 6 | Passed |
| `src/__tests__/adminDashboard.test.tsx` | Admin Dashboard INR display, Add Seats modal update, Delete confirmation modal, Create Event form (`Ticket Price (₹)`) & duplicate `eventCode` error handling | 2 | Passed |
| `src/__tests__/adminAnalytics.test.tsx` | Organizer Analytics KPIs in INR, booking statistics, popular events, capacity utilization, date-range/granularity filter submission, error state handling | 3 | Passed |
| `src/__tests__/digitalTickets.test.tsx` | Individual ticket cards on `/tickets`, `ACTIVE`/`USED` status display, owner QR pass reissue, caching issued QR tokens from booking | 2 | Passed |
| `src/__tests__/adminScanner.test.tsx` | `/admin/scanner` `ADMIN` route guard, manual token verification, camera scan & error handling, `ALREADY_USED` alert, live check-in history table | 2 | Passed |
| `src/__tests__/paymentCheckout.test.tsx` | `/checkout` demo disclaimer, INR totals, UPI QR warning & handle validation, Card client-side validation stripping raw PAN/CVV from payload, Net Banking `Demo Bank Authorization` failure flow, `MyBookingsPage` payment receipts & `Payment Attempts Log (Simulated)` | 2 | Passed |
| `src/__tests__/homePage.test.tsx` | `/` editorial homepage (Announcement bar, Nav links, Hero search, clearly labeled Sample Preview showcase in INR, Categories, Trending, How It Works, Sample Testimonials, accessible FAQ accordion, Footer) and live `GET /api/events` switching when authenticated | 2 | Passed |

---

## Production Build Verification

- **Backend TypeScript build (`cd backend; npm run build`)**: Exited with code `0` (`tsc`).
- **Frontend production build (`cd frontend; npm run build`)**: Exited with code `0` (`tsc -b && vite build`).
