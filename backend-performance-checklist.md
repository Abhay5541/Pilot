# Backend & Production Readiness Checklist

**App:** Theatre QR Snack Ordering (`Next.js App Router` + planned `Supabase Mumbai` + `Razorpay` + `Vercel`)  
**Rule:** Only backend/infrastructure items genuinely needed for this product are included below.

---

## Section 1: Production Backend Features & Security (MVP → Final Product)

1. **Replace in-memory store with Supabase Postgres**
   - Migrate `src/lib/data.ts` (`orders`, `menu_items`, `screens`, `shows`, `settings`) from `globalThis` memory to **Supabase Postgres (`ap-south-1`, Mumbai)** while keeping the same function contracts.
   - Use atomic SQL stock decrement (`WHERE id = $1 AND stock_qty >= $2`) during checkout so concurrent orders cannot oversell the last item.

2. **Real UPI payment gateway & refunds (Razorpay / Cashfree)**
   - Create gateway payment orders on the server inside `/api/orders` (using the order's `idempotency_key`).
   - Verify payment completion via **server-side webhook + HMAC signature check** before setting status to `paid` and issuing the pickup token.
   - Wire `/admin/uncollected` refund confirmation to the real gateway **Refund API** rather than only updating local status.

3. **Authentication, session cookies & API protection**
   - Add real credential verification (**Supabase Auth** or signed `HttpOnly` session cookies) for `/admin/login`.
   - Update `/api/staff/login` to issue a signed `HttpOnly` session cookie after verifying `staffPin`.
   - Protect `/staff/*`, `/admin/*`, and all Staff/Admin mutation API routes in Next.js middleware/handlers.
   - Add rate limiting on `/api/staff/login` (PIN brute-force protection) and `/api/orders/find` (phone lookup protection).

4. **Multi-theatre data scoping**
   - Add a `theatres` table and scope `menu_items`, `screens`, `shows`, `orders`, and `settings` by `theatre_id` / `theatre_slug` (replacing single-theatre `THEATRE_CONFIG` assumptions) when onboarding multiple cinemas.

5. **Real-time updates & error monitoring**
   - Add **Supabase Realtime** subscriptions for Kitchen (`/staff`) and Order status (`/order/[id]`), keeping existing polling as fallback.
   - Add server error tracking (e.g., **Sentry**) alongside Vercel logs.

---

## Section 2: Backend & Infrastructure Performance (Needed)

1. **Place servers close to the database**
   - Deploy Next.js API routes / Vercel serverless functions in **Mumbai (`bom1`)** alongside **Supabase Mumbai (`ap-south-1`)** to minimize checkout & order-status latency inside Indian theatres.

2. **Database indexes for common queries**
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

3. **Realtime UI listeners (`src/app/staff/page.tsx`, `src/app/order/[id]/OrderClient.tsx`)**
   - Subscribe to Supabase Realtime channels for live order updates and `"READY FOR PICKUP"` alerts while keeping the existing `3.5s–5s` polling as fallback.

---

## Section 4: Excluded (Not Needed for This App)
- **Stream AI responses token by token:** No LLM/AI chat in this product.
- **Redis cache:** Stock and order status must **never** be cached (`no-store`); Postgres + Supabase in the same Mumbai region is fast enough without Redis complexity.
- **Background job queue (BullMQ/SQS):** Checkout, UPI webhook verification, and stock updates are synchronous transactional operations; no heavy async jobs exist yet.
- **Load balance across multiple app instances:** Handled automatically by Vercel serverless scaling.
- **OpenTelemetry:** Overkill for a single-theatre MVP; Vercel logs + basic API timing logs are sufficient initially.
