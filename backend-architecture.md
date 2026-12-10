# Backend Architecture, Tech Stack & Implementation Plan

**Product:** Theatre Snacks — QR Interval Snack Ordering  
**Model:** **One isolated app + database per theatre** (single Git repo deployed per cinema with its own custom domain, `DATABASE_URL`, and Razorpay keys).  
**Companion Doc:** [backend-performance-checklist.md](./backend-performance-checklist.md)

---

## 1. Core Architecture Principles
- **Zero Vendor Lock-In:** Use Supabase **strictly as standard PostgreSQL** (`DATABASE_URL`). No `@supabase/supabase-js`, no Supabase Auth, no Edge Functions. Migrating to AWS RDS, Neon, or a VPS only requires `pg_dump` + changing `DATABASE_URL`.
- **Clean Repository Boundary:** UI and Route Handlers (`src/app/api/*`) never write raw SQL. Business logic and Drizzle queries live behind `src/lib/data.ts` (and modular helpers under `src/lib/db/`).
- **Server-Authoritative Money & Status:** All prices, taxes, platform fees, and totals are computed in **integer paise** on the server. Tokens and `paid` status are issued only after server-side payment/webhook verification.
- **Per-Theatre Isolation:** Every cinema gets its own deployment + Postgres database + custom domain (e.g., `snacks.grandcinema.in`).

---

## 2. Backend Tech Stack

| Layer | Technology | Why |
|---|---|---|
| **API & Server** | Next.js `16.5` App Router (`src/app/api/*`, Middleware) | Same repo as frontend, single deployment, fast iteration |
| **ORM & Driver** | `drizzle-orm` + `postgres` (`drizzle-kit` for migrations) | Tiny bundle, zero Rust binary cold-start on Vercel, works cleanly with port `6543` (`prepare: false`) |
| **Database** | PostgreSQL (`ap-south-1` Mumbai via Supabase DB-only) | Port `6543` Supavisor Transaction Pooler for runtime; Port `5432` Direct for migrations |
| **Validation** | `zod` | Edge validation of payloads, params, and `Idempotency-Key` |
| **Auth & Sessions** | `jose` (signed `HttpOnly` JWT cookies) + `bcryptjs` (admin password hash) | 100% self-owned Admin & Kitchen 4-digit PIN auth; zero external auth lock-in |
| **Payments** | Razorpay (`orders`, Checkout, HMAC Webhook, Refund API) | Standard Indian UPI gateway |
| **Live Updates** | Smart Delta Polling (`?since=` + `304 Not Modified`) | Resilient on spotty theatre 4G, ~90% less bandwidth/DB load, ₹0 extra cost |
| **Hosting** | Vercel (`bom1` Mumbai) | Auto-scales during interval bursts, built-in HTTPS, CDN, Brotli/Gzip |

---

## 3. PostgreSQL Schema (`src/lib/db/schema.ts`)

1. **`settings`** — `id`, `slug`, `name`, `tagline`, `gst_number`, `tax_rate_bps` (or numeric), `platform_fee_paise`, `support_phone`, `ebill_footer_note`, `cutoff_before_interval_minutes`, `payment_hold_minutes`, `pause_all_ordering`, `screen_count`, `screen_token_prefixes` (jsonb), `staff_pin_hash` / `staff_pin`, `admin_email`, `admin_password_hash`, `updated_at`.
2. **`screens`** — `screen_number` (PK), `auto_schedule`, `ordering_open`, `updated_at`.
3. **`shows`** — `id` (PK), `screen_number` (FK → `screens`), `movie_name`, `start_time`, `interval_start_time`, `interval_end_time`, `end_time`, `paused`, `created_at`.
4. **`menu_items`** — `id` (PK), `name`, `category`, `price_paise`, `stock_qty`, `in_stock`, `description`, `is_featured`, `is_combo`, `savings_paise`, `is_veg`, `icon`, `updated_at`.
5. **`orders`** — `id` (PK), `idempotency_key` (UNIQUE), `token` (UNIQUE per active show/day), `razorpay_order_id`, `razorpay_payment_id`, `screen_number`, `movie_name`, `show_id`, `customer_name`, `seat_number`, `phone`, `pickup_timing`, `status`, `subtotal_paise`, `tax_paise`, `platform_fee_paise`, `total_paise`, `tax_rate`, `gst_number`, `upi_ref`, `refund_requested`, `created_at`, `updated_at`, `expires_at`.
6. **`order_items`** — `id` (PK), `order_id` (FK → `orders`), `item_id` (FK → `menu_items`), `name`, `unit_price_paise`, `quantity`, `line_total_paise`.
7. **`audit_log`** — `id` (PK), `actor_role`, `action`, `entity_type`, `entity_id`, `before_json`, `after_json`, `created_at` (append-only).

---

## 4. End-to-End Backend Workflows

### A. QR Scan → Menu & Check-in (`GET /t/[theatre]/s/[screen]`)
1. Server validates `screen` exists (`<= settings.screenCount`) and checks `settings.pauseAllOrdering` + active `shows` + `cutoffBeforeIntervalMinutes`.
2. If invalid QR → redirect `/invalid`; if paused/closed → redirect `/closed`.
3. Otherwise returns menu items, active show, and screen status (`Cache-Control: no-store`).

### B. Checkout → Atomic Stock Lock → Razorpay Order (`POST /api/orders`)
1. Validate payload + `Idempotency-Key` with Zod.
2. Check if an order with `idempotency_key` already exists → return existing order immediately (no duplicate order or stock deduction).
3. Inside a single `db.transaction`:
   - Re-verify screen/show is open.
   - Fetch authoritative `menu_items` and `settings`.
   - Atomically decrement stock for each item: `UPDATE menu_items SET stock_qty = stock_qty - $qty WHERE id = $id AND in_stock = true AND stock_qty >= $qty` (if 0 rows updated → rollback and return `409 SOLD_OUT`).
   - Recompute `subtotalPaise`, `taxPaise`, `platformFeePaise`, `totalPaise` in integer paise.
   - Insert `orders` (`status = 'pending_payment'`, `expires_at = now + 5m`) + `order_items` + `audit_log`.
4. Create Razorpay order on the server (with `AbortSignal.timeout(6000)`), save `razorpay_order_id`, and return order + Razorpay order details to `PayClient.tsx`.

### C. Payment Confirmation (`POST /api/webhooks/razorpay` + Verify)
1. Verify Razorpay HMAC-SHA256 signature (`RAZORPAY_WEBHOOK_SECRET`).
2. Inside `db.transaction`:
   - Confirm order is still `pending_payment` (or already `paid` → return `200` idempotently).
   - Generate collision-safe pickup token (e.g., `A-042` using `screenTokenPrefixes[screenNumber]`).
   - Update `status = 'paid'`, store `razorpay_payment_id` / `upi_ref`, and append `audit_log`.
3. If payment fails or expires (`5 min`), mark `cancelled`/`expired` and atomically restore `stock_qty`.

### D. Kitchen Queue & Customer Tracking (`304` Delta Polling)
- Kitchen (`/staff`) and Customer (`/order/[id]`) poll every `3.5s–5s` with `?since=<lastUpdatedAt>`.
- Server checks `MAX(updated_at)` on relevant rows; if unchanged, returns **`304 Not Modified`** (0 bytes JSON).
- Staff status updates (`accepted → preparing → packing → ready → collected`) enforce valid state transitions and append `audit_log`.

### E. Admin Operations & Refunds
- Protected by `jose` signed `HttpOnly` JWT cookie (`role = 'admin'`) checked in `middleware.ts` and API handlers.
- Refund confirmation in `/admin/uncollected` calls the Razorpay Refund API first, then updates `status = 'refunded'` + `audit_log`.

---

## 5. Step-by-Step Implementation Plan

1. **Step 1 — Setup & Schema:** Add `.env.example`, install `drizzle-orm`, `postgres`, `drizzle-kit`, `jose`, `bcryptjs`, configure `src/lib/db/` client (port `6543` with `prepare: false`) & schema (`src/lib/db/schema.ts`), and generate initial SQL migration + indexes.
2. **Step 2 — Repository Migration:** Replace `globalThis` memory in `src/lib/data.ts` with Drizzle transactions, atomic stock deduction, `Idempotency-Key` handling, state machine checks, and `audit_log` writes.
3. **Step 3 — Auth & Middleware:** Build `/api/admin/login`, `/api/logout`, cookie signing in `/api/staff/login`, and `src/middleware.ts` protecting `/staff/*`, `/admin/*`, and mutation APIs.
4. **Step 4 — Razorpay Integration:** Wire server order creation, `/api/webhooks/razorpay` HMAC verification, Refund API, and update `PayClient.tsx` (remove `Demo controls`, load Razorpay Checkout).
5. **Step 5 — Delta Polling & Worst-Case Testing:** Add `?since=` / `304 Not Modified` support and test all 6 worst-case scenarios in `backend-performance-checklist.md`.

---

## 6. Reliability, Backups, Security & CI/CD
- **Server-Only DB Access:** The browser never connects to PostgreSQL directly (no public PostgREST exposure). All DB access goes through our Next.js server behind `src/lib/data.ts`.
- **Availability & Recovery:** Daily automated `pg_dump` backups (via GitHub Actions or DB provider) + full SQL transaction rollbacks on mid-order failures + `AbortSignal.timeout` on Razorpay calls.
- **Rate Limiting & Error Tracking:** Sliding-window rate limiting on `/api/staff/login` and `/api/orders/find`; structured error logging + Sentry at launch.
- **CI/CD & Version Control:** Single Git repo with versioned Drizzle SQL migrations (`drizzle/`), `npx tsc --noEmit`, and `npm run lint` checks before deploying per theatre.

---

## 7. Step-by-Step Verification Checklist (Check Off After Each Step)

### After Step 1 (Setup & Schema)
- [x] `.env.example` documents `DATABASE_URL` (port `6543`), `DIRECT_URL` (port `5432`), `AUTH_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`, `RAZORPAY_*`.
- [x] All 7 tables (`settings`, `screens`, `shows`, `menu_items`, `orders`, `order_items`, `audit_log`) + composite indexes + unique constraints exist in `src/lib/db/schema.ts`.
- [x] `npx tsc --noEmit` passes with 0 errors.

### After Step 2 (Repository Migration)
- [x] `src/lib/data.ts` reads/writes Postgres via Drizzle with `BEGIN/COMMIT/ROLLBACK` transactions.
- [x] Stock deduction uses atomic `WHERE stock_qty >= requested_qty` (no in-memory check-then-update).
- [x] Prices, taxes, and platform fees are recomputed server-side in integer paise.
- [x] `Idempotency-Key` prevents duplicate orders/tokens on retry; `audit_log` records state changes.
- [x] `npx tsc --noEmit` passes with 0 errors.

### After Step 3 (Auth & Middleware)
- [x] `/api/admin/login` and `/api/staff/login` issue signed `HttpOnly` JWT cookies via `jose`.
- [x] `src/middleware.ts` and API handlers block unauthenticated/wrong-role access (`401/403`) on `/staff/*`, `/admin/*`, and mutation endpoints.
- [x] Rate limiting protects `/api/staff/login` and `/api/orders/find`.

### After Step 4 (Razorpay Integration)
- [x] `/api/orders` creates Razorpay orders with `AbortSignal.timeout`.
- [x] `/api/webhooks/razorpay` verifies HMAC-SHA256 signature before marking `paid` and issuing pickup token.
- [x] `/admin/uncollected` calls Razorpay Refund API before marking `refunded`.
- [x] `PayClient.tsx` loads Razorpay Checkout (`next/script`) and removes `Demo controls`.

### After Step 5 (Delta Polling, Tests & Pre-Launch)
- [x] `?since=` / `304 Not Modified` delta polling works on `/staff` and `/order/[id]`.
- [x] All 6 worst-case scenarios in `backend-performance-checklist.md` (Section 4) verified (live Postgres concurrency, rollback, idempotency, JWT, HMAC, and state-machine/role guards).
- [x] Daily `pg_dump` backup workflow and `npx tsc --noEmit` pass cleanly.
