# Backend & Production Readiness Checklist

**App:** Theatre QR Snack Ordering (`Next.js App Router` + `Drizzle ORM` + `Portable Postgres via DATABASE_URL` + `jose JWT` + `Razorpay` + `Vercel`)  
**Architecture Doc:** [backend-architecture.md](./backend-architecture.md)  
**Deployment Model:** **One isolated app + DB per theatre** (single Git repo deployed per cinema with its own custom domain, `DATABASE_URL`, and Razorpay keys).  
**Rule:** Only backend/infrastructure items genuinely needed for this product are included below.

---

## Section 1: Production Backend Features, Correctness & Security (MVP → Final Product)

1. **Supabase Postgres, Transactions & Clean Repository Boundary**
   - Migrate `src/lib/data.ts` (`orders`, `menu_items`, `screens`, `shows`, `settings`) from `globalThis` memory to **Supabase Postgres (`ap-south-1`, Mumbai)** while keeping route handlers thin and isolating SQL/DB types behind the repository/service boundary.
   - **Integer currency only:** Store and calculate all prices, taxes, platform fees, discounts, and totals in **integer paise**—never floats.
   - **Server-side pricing:** Recompute line items, taxes, and fees on the server from authoritative menu/settings rows; never trust client-submitted prices or totals.
   - **Atomic financial & state writes:** Wrap order creation, `order_items`, stock deduction, and audit logging inside a single DB transaction (`BEGIN / COMMIT / ROLLBACK`).
   - **Immutable audit trail:** Append critical transitions (order placed, paid, preparing, ready, collected, cancelled/refunded, menu/price/schedule edits) to an append-only `audit_log` with actor, timestamp, and before/after values.

2. **Concurrency, Stock & Order State Machine**
   - **Prevent overselling under interval rush:** Deduct stock atomically inside the order transaction using conditional updates (`WHERE stock_qty >= requested_qty`) or row locks (`SELECT ... FOR UPDATE`)—never check-then-update in memory.
   - **Idempotent checkout & confirmation:** Require `Idempotency-Key` on order creation and payment confirmation; on retry, return the original outcome without duplicating orders, tokens, or stock deductions.
   - **Concurrent admin edits:** Resolve atomically against current DB state or reject cleanly (`409`) if an item is disabled/sold out or a show closes mid-checkout.
   - **Strict order state machine:** Enforce valid transitions (`pending_payment` → `paid` → `accepted` → `preparing` → `packing` → `ready` → `collected`, plus `cancelled` / `refunded`) at the service/DB layer and reject invalid jumps.
   - **Collision-safe pickup tokens:** Guarantee unique pickup tokens per active show/day with a DB uniqueness constraint and collision retry logic.
   - **Stale pending order expiry:** Expire abandoned `pending_payment` orders and release held stock on a clear rule without racing in-flight payment confirmation.

3. **Real UPI Payment Gateway, Refunds & API Error Hygiene (Razorpay / Cashfree)**
   - Create gateway orders on the server inside `/api/orders` (using the order's `idempotency_key`).
   - Verify payment completion via **server-side webhook + HMAC signature check** before marking `paid` and issuing the pickup token.
   - Wire `/admin/uncollected` refund confirmation to the real gateway **Refund API** rather than only updating local status.
   - **Edge validation & standardized errors:** Validate bodies, query/path params, and `Idempotency-Key` with Zod; return consistent shapes and HTTP codes (`400`, `401/403`, `404`, `409`, `422`, `500`) without leaking stack traces or SQL errors.

4. **Authentication, Scope Isolation & Security**
   - Add real credential verification (**`jose` signed `HttpOnly` JWT cookies** + Next.js Middleware, zero external auth lock-in) for `/admin/login` and `/api/staff/login`.
   - Enforce strict role separation (**Customer** QR order/status vs **Staff** queue vs **Admin** menu/schedules/QR/settings) in middleware and API handlers—never rely on UI hiding alone.
   - **QR context verification:** Validate screen/show payloads against active schedules so expired, inactive, or forged QR URLs cannot place orders on closed screens.
   - **Per-theatre physical isolation:** Because each theatre runs its own isolated deployment + `DATABASE_URL`, no multi-tenant `theatres` table is needed; screen-level scoping + server-side role checks isolate Customer, Staff, and Admin access cleanly.
   - **Rate limiting:** Protect `/api/staff/login` (PIN brute-force) and `/api/orders/find` (phone lookup).

5. **Live Updates (`304` Delta Polling), Side Effects & Error Monitoring**
   - Keep zero-lock-in **smart delta polling (`?since=timestamp` / `304 Not Modified`)** for Kitchen (`/staff`) and Order status (`/order/[id]`)—resilient on low-signal cinema 4G with ~90% lower DB/network overhead than full-list polling.
   - Keep the synchronous checkout path focused on validation, atomic commit, and token issuance; decouple non-critical side effects safely.
   - Add server error tracking (e.g., **Sentry**) alongside Vercel logs.

---

## Section 2: Backend & Infrastructure Performance (Needed)

1. **Place servers close to the database**
   - Deploy Next.js API routes / Vercel serverless functions in **Mumbai (`bom1`)** alongside **Supabase Mumbai (`ap-south-1`)** to minimize checkout & order-status latency inside Indian theatres.

2. **Database indexes & migration discipline**
   - Write versioned SQL migrations and test rollback/failure paths.
   - Add Postgres indexes on:
     - `orders(screen_number, status, created_at)` (Kitchen live board & Admin reports)
     - `orders(phone, created_at)` (`/find` lookup)
     - `orders(idempotency_key)` (unique index to prevent double charges on checkout retries)
     - `shows(screen_number, start_time)` (active show resolution)

3. **Fix N+1 queries & select only needed columns**
   - Fetch `orders` joined with `order_items` in a single query instead of querying items per order.
   - Select only required columns on `/api/orders/find`, `/api/menu/stock`, and Kitchen polling endpoints (never `select *` when only status/token/items are needed).

4. **Use database connection pooling**
   - Use Supabase's **Transaction Pooler (Supavisor)** URL for serverless Next.js API routes so interval rush traffic doesn't exhaust Postgres connections.

5. **Set timeouts for external API calls**
   - Wrap Razorpay/Cashfree order creation, payment verification, and webhook calls with explicit `AbortSignal.timeout(...)` (e.g., `5000–8000ms`) so a slow gateway call routes cleanly to `/order/[id]/pending` instead of hanging.

6. **Run independent requests in parallel**
   - In server loaders (`/t/[theatre]/s/[screen]`, `/admin/dashboard`, `/admin/reports`), fetch independent queries (`menu`, `screen`, `settings`) via `Promise.all(...)` rather than awaiting sequentially.

7. **Enable Brotli/Gzip compression & CDN + browser caching for static files**
   - Vercel automatically handles **Brotli/Gzip**, **Edge CDN**, and **long-lived browser caching** for `/_next/static/*` and `public/images/*`. Keep stock & order APIs strictly `cache: "no-store"` (per project rules).

8. **Paginate or cap historical Admin API results**
   - Keep `/staff` active orders unpaginated (small live queue), **but** add date-range filtering / pagination on `/api/orders` for `/admin/reports` once order history grows beyond a few hundred rows.

9. **Track real user speed (RUM)**
   - Enable **Vercel Speed Insights** (or Web Vitals) in production to monitor real moviegoer load times inside low-signal auditoriums.

---

## Section 3: Frontend Switchover Steps (Do While Integrating Backend)

1. **Payment checkout (`src/app/t/[theatre]/s/[screen]/pay/PayClient.tsx`)**
   - Remove `<details> Demo controls` (`Simulate failed`, `Simulate pending`, `Simulate expired`).
   - Load Razorpay / Cashfree Checkout via `next/script` (`strategy="afterInteractive"`) using the real gateway `order_id` returned by `/api/orders`.

2. **Admin login (`src/app/admin/login/page.tsx`)**
   - Submit email/password to the real Supabase Auth / session endpoint instead of redirecting straight to `/admin/dashboard`.

3. **Realtime / Delta Polling UI listeners (`src/app/staff/page.tsx`, `src/app/order/[id]/OrderClient.tsx`)**
   - Upgrade existing `3.5s–5s` polling to send `?since=<lastUpdatedAt>` and handle `304 Not Modified` cleanly so unchanged polls skip re-renders and JSON parsing.

---

## Section 4: Worst-Case Scenarios to Explicitly Test Before Shipping

1. **Last 1 unit of popcorn:** Two users submit orders for the final unit at the exact same millisecond → only one succeeds; the other gets a clean `409` out-of-stock response; stock never goes below `0`.
2. **Mobile network drop right after tap:** User taps checkout, request times out on mobile, client retries with the same `Idempotency-Key` → only one order and one pickup token exist, and stock is deducted once.
3. **Price/tax rounding edge cases:** Odd tax percentages and multi-item quantities → every calculation stays exact in integer paise with zero floating-point drift.
4. **Mid-order DB failure:** Constraint violation or connection drop halfway through writing order + items + stock deduction → full rollback occurs with zero orphan rows or half-updated stock.
5. **Wrong QR / wrong role:** Customer attempts staff queue status changes or admin menu updates → rejected with `401/403`; invalid/inactive QR context → rejected cleanly.
6. **Staff double-tap on queue:** Staff clicks "Mark Ready" or "Handed over" twice quickly or out of order → handled idempotently or rejected cleanly without corrupting the order lifecycle.

---

## Section 5: Excluded (Not Needed for This App)
- **Stream AI responses token by token:** No LLM/AI chat in this product.
- **Redis cache:** Stock and order status must **never** be cached (`no-store`); Postgres + Supabase in the same Mumbai region is fast enough without Redis complexity.
- **Background job queue (BullMQ/SQS):** Checkout, UPI webhook verification, and stock updates are synchronous transactional operations; no heavy async jobs exist yet.
- **Load balance across multiple app instances:** Handled automatically by Vercel serverless scaling.
- **OpenTelemetry:** Overkill for a single-theatre MVP; Vercel logs + basic API timing logs are sufficient initially.
