# Test Report — Event Ticket Booking System

## Summary

| Suite | Runner | Test Files | Total Tests | Passed | Failed |
| --- | --- | ---: | ---: | ---: | ---: |
| Backend (Unit + Integration) | Vitest + Supertest (PostgreSQL 18) | 15 | 71 | 71 | 0 |
| Frontend (Component + Flow) | Vitest + React Testing Library (`jsdom`) | 4 | 15 | 15 | 0 |
| **Total** | **Vitest** | **19** | **86** | **86** | **0** |

All tests execute without skipped or relaxed assertions. Backend integration tests run sequentially against a dedicated PostgreSQL test database (`event_booking_test`) reset between test cases.

---

## Backend Test Suite (`71/71` Passed)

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
| `tests/integration/events.create.test.ts` | `POST /api/events`, `ADMIN` RBAC, duplicate `eventCode` (`409`), payload validation (`400`) | 5 | Passed |
| `tests/integration/events.list.test.ts` | `GET /api/events` upcoming-only chronological filtering, empty list, `401` | 3 | Passed |
| `tests/integration/events.search.test.ts` | `GET /api/events/search` by `name`, `venue`, `category`, `q`, date range, price range, invalid range `400` | 5 | Passed |
| `tests/integration/events.update.test.ts` | `PUT /api/events/:id` partial updates, self-code retention, conflicting `eventCode` `409`, UUID/404 | 4 | Passed |
| `tests/integration/events.delete.test.ts` | `DELETE /api/events/:id`, RBAC, UUID/404, `409` rejection when bookings exist | 4 | Passed |
| `tests/integration/events.addSeats.test.ts` | `POST /api/events/:id/add-seats`, atomic increment, concurrent `Promise.all` safety, invalid count `400` | 5 | Passed |
| `tests/integration/bookings.create.test.ts` | `POST /api/events/:id/book`, price snapshot, invalid quantities, insufficient seats `409`, past event `400`, 8-way concurrency test, transaction rollback | 7 | Passed |
| `tests/integration/bookings.me.test.ts` | `GET /api/bookings/me` user isolation, event details inclusion, sensitive field exclusion | 3 | Passed |
| `tests/integration/bookings.cancel.test.ts` | `POST /api/bookings/:id/cancel`, ownership (`403` even for other `ADMIN`), duplicate & concurrent cancel `409`, post-start `400`, seat restoration, rollback | 7 | Passed |

---

## Frontend Test Suite (`15/15` Passed)

Command:

```powershell
cd frontend
npm test
```

| Test File | Scope | Tests | Result |
| --- | --- | ---: | --- |
| `src/__tests__/format.test.ts` | INR (`en-IN`) formatting (`₹0.00`, `₹499.00`, `₹1,499.50`), Indian lakh grouping (`₹1,50,000.00`), no USD symbols | 3 | Passed |
| `src/__tests__/auth.test.tsx` | Unauthenticated `/events` redirect to `/login`, registration flow, USER login & hidden Admin link, error banner, `/admin` guard for `USER` | 5 | Passed |
| `src/__tests__/eventsAndBooking.test.tsx` | Upcoming event cards in INR, disabled Book on sold-out/started events, search & INR price filter labels (`₹`), BookingModal total & seat update, MyBookings cancellation, EventDetails booking | 5 | Passed |
| `src/__tests__/adminDashboard.test.tsx` | Admin Dashboard INR display, Add Seats modal update, Delete confirmation modal, Create Event form (`Ticket Price (₹)`) & duplicate `eventCode` error handling | 2 | Passed |

---

## Production Build & Live E2E Verification

- **Backend TypeScript build (`npm run build`)**: Exited with code `0` (`tsc`).
- **Frontend production build (`npm run build`)**: Exited with code `0` (`tsc -b && vite build`).
- **Live E2E Verification**: Verified against running `backend/dist/server.js` (`http://localhost:5000`), `frontend` Vite preview (`http://localhost:4173`), and PostgreSQL 18 (`event_booking_dev`):
  - Full `ADMIN` API & UI lifecycle (`login`, `create`, `duplicate 409`, `update`, `add-seats`, `delete`).
  - Full `USER` API & UI lifecycle (`register`, `login`, `events` browse/search/filter, `EventDetails` booking, `My Bookings`, `cancel`, `USER` `/admin` redirect guard, `390x844` mobile layout without overflow).
  - Live HTTP 3-way concurrent booking test (`POST /api/events/:id/book`) verified `2` succeeded (`201`) and `1` failed (`409`) without overselling.
