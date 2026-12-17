# CuePop — Improvement Plan

> **How to use this file**
> Work through these steps one at a time, in order. When you are ready to build a step, tell the AI:
> **`Implement Step N from docs/IMPROVEMENT_PLAN.md only`**

---

## Summary Table

| Step | Name | Effort | Risk | Status |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Automatic "order ready" notifications (WhatsApp/SMS + Web Push) | Medium (2–4 days) | Medium | Not started |
| 2 | Interval rush handling (pickup slots, screen capacity, `/staff` batching) | Large (4–6 days) | High | Not started |
| 3 | Fewer cart fields (optional name, saved phone/seat, one-tap reorder) | Small (1–2 days) | Low | Not started |
| 4 | Earlier pre-ordering (lobby/entrance QR & longer `openBeforeShowMinutes`) | Small–Medium (1–3 days) | Medium | Not started |
| 5 | Seat validation (row/seat ranges per screen + general-admission/zone option) | Medium (2–3 days) | Low | Not started |
| 6 | Multi-theater tenancy (`theatre_id` across tables, replacing `settings.id = 1`) | Large (7–12 days) | High | Not started |
| 7 | Smaller items (low-brightness toggle, per-show/screen menus, Redis rate limit, SaaS pricing) | Medium (3–5 days total) | Low–Medium | Not started |

---

## Do Not Break (Core Invariants)

Every change in this plan must preserve these five production behaviors:

1. **Payment flow:** Order creation (`POST /api/orders` → `createOrder` in `src/lib/data.ts`) creates a `pending_payment` order with server-calculated integer paise (`subtotalPaise`, `taxPaise`, `platformFeePaise`, `totalPaise`). Payment is confirmed only after signature verification in `POST /api/razorpay/verify` (`src/app/api/razorpay/verify/route.ts`) or `POST /api/webhooks/razorpay` (`src/app/api/webhooks/razorpay/route.ts`) via `confirmRazorpayPayment`.
2. **Idempotency keys:** Every checkout request carries `idempotencyKey` enforced by `uq_orders_idempotency_key` on `orders` (`src/lib/db/schema.ts`), and `POST /api/razorpay/order` reuses `meta.razorpayOrderId` so double-taps or retries never double-charge.
3. **Token sequencing:** Pickup tokens (`A-001`, `B-001`, etc.) are allocated inside `createOrder` under `pg_advisory_xact_lock(hashtext(tokenScope))` and enforced by `uq_orders_token_scope` (`tokenScope`, `token`).
4. **Stock handling:** `createOrder` atomically decrements `menu_items.stock_qty` inside the DB transaction and rolls back (`SoldOutRollbackError` → `SOLD_OUT`) if any item runs out; expired `pending_payment` orders restock automatically; `check` constraints (`chk_menu_stock_non_neg`, `chk_order_item_qty_pos`) must remain intact.
5. **Refund flagging:** If Razorpay payment arrives after `expiresAt` (`cancelled`), `confirmRazorpayPayment` records `razorpayPaymentId` and sets `refundRequested: true` (`late_payment_after_expiry`) so Admin sees it in `/admin/uncollected` and `/admin/dashboard` Important Alerts. Admin refunds in `PATCH /api/orders/[id]` call `refundRazorpayPayment` before marking `refunded`.

---

## Step 1: Automatic "Order Ready" Notifications (WhatsApp/SMS and Web Push)

- **Status:** Not started
- **Why it matters:** Moviegoers put their phones away inside a dark auditorium and may miss when their snack status changes to `ready`. Automatic alerts (Web Push, WhatsApp, or SMS) bring customers to the counter at the right moment and reduce uncollected orders and refund requests.
- **Current state:**
  - `src/app/order/[id]/OrderClient.tsx` updates order status live via `subscribeToSingleOrder` (`src/lib/realtime.ts`) and polling, and provides only a manual `"Save e-bill on WhatsApp"` (`wa.me`) share link.
  - `src/app/api/orders/[id]/route.ts` (`PATCH`) calls `updateOrderStatus` (`src/lib/data.ts`) when staff mark an order `ready` from `src/app/staff/page.tsx`.
  - No Web Push VAPID keys, service worker, SMS provider, or Meta WhatsApp Business API integration exists today.
- **Proposed change:**
  - Add optional **Web Push** opt-in on `/order/[id]` (`OrderClient.tsx`) using a lightweight service worker (`public/sw.js`) so Chrome/Android users get a lock-screen ping when status turns `ready`.
  - Add server-side **WhatsApp Business / SMS** notification dispatch triggered asynchronously when `updateOrderStatus` transitions an order to `"ready"`, using the customer's `phone` and `token`.
  - Log delivery attempts so notifications never run twice for the same order (`readyNotifiedAt`) and never block the staff `"Mark Ready"` tap.
- **Files likely affected:**
  - `public/sw.js` (**NEW**)
  - `src/lib/notifications.ts` (**NEW**)
  - `src/app/api/push/subscribe/route.ts` (**NEW**)
  - `src/lib/db/schema.ts` (**MODIFY**)
  - `src/lib/data.ts` (**MODIFY**)
  - `src/app/api/orders/[id]/route.ts` (**MODIFY**)
  - `src/app/order/[id]/OrderClient.tsx` (**MODIFY**)
  - `src/app/admin/settings/page.tsx` (**MODIFY**)
- **Database changes:**
  - Add `readyNotifiedAt: timestamp("ready_notified_at", { withTimezone: true })` and `pushSubscriptionJson: jsonb("push_subscription_json")` to `orders` in `src/lib/db/schema.ts` (or a small `push_subscriptions` table).
  - Add toggle column `enableReadyNotifications` to `settings` in `src/lib/db/schema.ts`.
  - Generate and apply a new Drizzle migration in `drizzle/` via `npm run db:generate` and `npm run db:migrate`.
- **New services, packages, or env variables needed, and approximate cost:**
  - Package: `web-push` (free, open-source) for Web Push; optional WhatsApp/SMS provider (Meta WhatsApp Cloud API, Gupshup, Interakt, or MSG91).
  - Env vars: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (free); plus `WHATSAPP_API_TOKEN` / `WHATSAPP_PHONE_NUMBER_ID` or `SMS_API_KEY` if using WhatsApp/SMS.
  - Approximate cost: Web Push is ₹0; WhatsApp utility templates in India are ~₹0.12–₹0.35 per message; SMS is ~₹0.15–₹0.25 per message.
- **Risks:**
  - Slow or failing third-party WhatsApp/SMS API calls inside `PATCH /api/orders/[id]` could freeze the kitchen board during interval rush if awaited synchronously.
  - iOS Safari requires the site to be added to Home Screen for Web Push, so Web Push alone will miss iPhone users.
  - Duplicate status taps could send two messages if `readyNotifiedAt` is not checked atomically.
- **Safe rollout:**
  - Gate behind `enableReadyNotifications` in `settings` (default `false`), and send notifications fire-and-forget with a short timeout (2–3s) after the DB status update succeeds.
  - Guard with `WHERE status = 'ready' AND ready_notified_at IS NULL` so each order is notified at most once.
  - Rollback: flip `enableReadyNotifications` to `false` in `/admin/settings`.
- **Test checklist:**
  - Manual: Subscribe on `/order/[id]` (Android/Desktop Chrome), mark order `ready` in `/staff`, verify push notification arrives with token and counter name; verify toggling `ready` twice sends only 1 alert.
  - Automated: Unit test notification dispatcher mocking provider failure (verify `PATCH /api/orders/[id]` still returns `200`).
- **Effort:** Medium (2–4 days)
- **Dependencies:** None (requires verified Meta Business / SMS account for production WhatsApp/SMS).

---

## Step 2: Interval Rush Handling (Pickup Time Slots, Per-Screen Capacity, and `/staff` Batching View)

- **Status:** Not started
- **Why it matters:** When 300+ moviegoers order for the same 15-minute interval, the kitchen can get overwhelmed if every order expects pickup at the exact same minute. Pickup slots, per-screen caps, and grouped prep batches let kitchen staff pack items in bulk and keep queues moving.
- **Current state:**
  - `src/lib/types.ts` defines `PICKUP_TIMINGS = ["before_interval", "during_interval"]` (`orders.pickup_timing` in `src/lib/db/schema.ts`), and `src/app/t/[theatre]/s/[screen]/cart/CartClient.tsx` lets users pick between those two options.
  - `src/app/staff/page.tsx` renders an individual order queue sorted by interval countdown (`intervalInMinutes`) and filtered by `screenFilter`, with no grouped batch view or per-screen order capacity limit.
  - `screens` and `shows` in `src/lib/db/schema.ts` have no `maxOrdersPerShow` or pickup slot configuration.
- **Proposed change:**
  - Add optional **pickup slots** (e.g., `Before Interval`, `Interval Slot 1 (First 7m)`, `Interval Slot 2 (Last 8m)`) and an optional **per-screen/per-show order capacity cap** configurable in `/admin/screens` or `/admin/settings`.
  - In `createOrder` (`src/lib/data.ts`), check slot/show capacity atomically inside the transaction before reserving stock and allocating a token.
  - Add a **"Batch Prep"** toggle/view in `src/app/staff/page.tsx` that groups active `paid` / `accepted` / `preparing` orders by **Screen + Pickup Slot** and sums total item quantities (e.g., `Screen 2 · During Interval: 14× Butter Popcorn, 9× Cola`).
- **Files likely affected:**
  - `src/lib/db/schema.ts` (**MODIFY**)
  - `src/lib/types.ts` (**MODIFY**)
  - `src/lib/data.ts` (**MODIFY**)
  - `src/app/api/screens/route.ts` (**MODIFY**)
  - `src/app/t/[theatre]/s/[screen]/cart/CartClient.tsx` (**MODIFY**)
  - `src/app/staff/page.tsx` (**MODIFY**)
  - `src/app/admin/screens/page.tsx` (**MODIFY**)
- **Database changes:**
  - Add `pickupSlot: text("pickup_slot")` to `orders` (keeping `pickupTiming` for backward compatibility).
  - Add `maxOrdersPerSlot: integer("max_orders_per_slot")` (nullable = unlimited) to `screens` or `shows`.
  - Generate and apply migration in `drizzle/`.
- **New services, packages, or env variables needed, and approximate cost:**
  - None (₹0).
- **Risks:**
  - Checking capacity without locking could allow overselling a slot by 1–2 orders during simultaneous checkout bursts; checking under `pg_advisory_xact_lock(hashtext(tokenScope))` (already present in `createOrder`) prevents races.
  - Returning an unclear error when a slot is full could frustrate users instead of prompting them to pick the next open slot or routing cleanly to `/closed`.
- **Safe rollout:**
  - Keep `maxOrdersPerSlot` nullable (`unlimited` by default) and `pickupSlot` optional in `CreateOrderSchema` so existing carts and QR flows continue working unchanged.
  - Rollback: set `maxOrdersPerSlot = null` in `/admin/screens` and keep `/staff` default view on individual tickets.
- **Test checklist:**
  - Manual: Set `maxOrdersPerSlot = 2`, place 2 orders, verify 3rd order receives a clear slot-full message; switch `/staff` to Batch View and confirm item totals match individual orders.
  - Automated: Integration test concurrent `createOrder` calls against a capped slot; verify `npx tsc --noEmit` and `npm run build`.
- **Effort:** Large (4–6 days)
- **Dependencies:** None.

---

## Step 3: Fewer Cart Fields (Optional Name, Remember Phone/Seat, One-Tap Reorder)

- **Status:** Not started
- **Why it matters:** Typing a full name, seat number, and 10-digit phone number in a dark cinema hall slows down checkout and causes drop-offs. Remembering details for returning customers and letting them reorder past favorites cuts checkout down to seconds.
- **Current state:**
  - `CreateOrderSchema` in `src/lib/types.ts` requires `customerName` (`min(2)`), `seatNumber` (`min(1)`), and `phone` (10+ digits).
  - `src/components/CartContext.tsx` persists `theatre_snacks_cart_v2` in `localStorage` (`customerDetails`, items, `idempotencyKey`), and `src/app/order/[id]/OrderClient.tsx` saves `theatre_snacks_last_order_v1`.
  - `src/app/find/page.tsx` and `GET /api/orders/find` look up past orders by phone, but there is no `"Reorder"` button on `/find` or `/order/[id]`.
- **Proposed change:**
  - Make `customerName` **optional** in `CreateOrderSchema` and `CartClient.tsx` (defaulting server-side to `"Guest"` if omitted, while keeping `seatNumber` and `phone` required for counter lookup/refunds).
  - Persist `phone` and `seatNumber` separately in `localStorage` (`theatre_snacks_profile_v1`) even after `clearCart()` clears the cart on payment success, so returning moviegoers don't retype them.
  - Add a **"Reorder items"** button on `/order/[id]` (`OrderClient.tsx`) and `/find` (`src/app/find/page.tsx`) that loads those items (for currently in-stock items) into `CartContext` and opens `/t/[theatre]/s/[screen]/cart` with a fresh `idempotencyKey`.
- **Files likely affected:**
  - `src/lib/types.ts` (**MODIFY**)
  - `src/lib/data.ts` (**MODIFY**)
  - `src/components/CartContext.tsx` (**MODIFY**)
  - `src/app/t/[theatre]/s/[screen]/cart/CartClient.tsx` (**MODIFY**)
  - `src/app/order/[id]/OrderClient.tsx` (**MODIFY**)
  - `src/app/find/page.tsx` (**MODIFY**)
- **Database changes:**
  - None (`orders.customer_name` is already `text NOT NULL`, so storing `"Guest"` when blank requires zero schema changes).
- **New services, packages, or env variables needed, and approximate cost:**
  - None (₹0).
- **Risks:**
  - Reordering must **always** generate a brand-new `idempotencyKey` and re-read current live menu prices/stock from the server — never reuse old order totals or old `idempotencyKey`.
  - If a reordered item is now `sold out` or archived, the cart must filter/flag it clearly instead of failing silently.
- **Safe rollout:**
  - Backward-compatible: `customerName` remains accepted when provided, and old `localStorage` keys continue to hydrate cleanly.
  - Rollback: revert `customerName` to required in `CreateOrderSchema` if theatre staff require full names.
- **Test checklist:**
  - Manual: Checkout with blank name (verify order shows `"Guest"`), complete payment, return to menu and verify phone/seat prefill; tap `"Reorder"` on `/order/[id]` and verify a new `idempotencyKey` and current prices are used.
  - Automated: Unit test `CreateOrderSchema` with empty/omitted `customerName`.
- **Effort:** Small (1–2 days)
- **Dependencies:** None.

---

## Step 4: Earlier Pre-Ordering (Lobby/Entrance QR and Longer `openBeforeShowMinutes` Window)

- **Status:** Not started
- **Why it matters:** Many moviegoers want to order snacks while standing in the lobby before entering the auditorium or before trailers start. Supporting a lobby/entrance QR and a wider `openBeforeShowMinutes` window captures those pre-show sales.
- **Current state:**
  - `settings.openBeforeShowMinutes` in `src/lib/db/schema.ts` defaults to `10` (validated `0..180` in `src/app/api/settings/route.ts`).
  - `src/app/admin/qr/page.tsx` generates screen-specific QR URLs (`/t/[theatre]/s/[screen]`) with no general lobby/screen-picker landing QR.
  - `src/app/t/[theatre]/s/[screen]/page.tsx` checks `resolvedScreen.orderingOpen` and redirects/blocks if the screen is closed.
- **Proposed change:**
  - Raise the allowed `openBeforeShowMinutes` range in `src/app/api/settings/route.ts` and `src/app/admin/settings/page.tsx` (e.g., `0..360` minutes so theatres can open ordering hours before showtime).
  - Add a **"Lobby / Entrance QR (All Screens)"** option in `src/app/admin/qr/page.tsx` pointing to a lightweight screen-selector route (e.g., `/t/[theatre]` or `/lobby/[theatre]`) where lobby guests pick their Screen & Movie before entering `/t/[theatre]/s/[screen]`.
- **Files likely affected:**
  - `src/app/t/[theatre]/page.tsx` (**NEW**)
  - `src/app/api/settings/route.ts` (**MODIFY**)
  - `src/app/admin/settings/page.tsx` (**MODIFY**)
  - `src/app/admin/qr/page.tsx` (**MODIFY**)
  - `src/lib/data.ts` (**MODIFY**)
- **Database changes:**
  - None (`settings.open_before_show_minutes` is already an `integer`).
- **New services, packages, or env variables needed, and approximate cost:**
  - None (₹0).
- **Risks:**
  - If `openBeforeShowMinutes` is very large (e.g., 240+ min) and two shows are scheduled close together on the same screen, `resolveScreenState` in `src/lib/data.ts` must still match the **next upcoming show** cleanly without overlapping token scopes (`tokenScope = todayYmd#showId`).
- **Safe rollout:**
  - Screen-specific QRs (`/t/[theatre]/s/[screen]`) remain untouched; the lobby QR is additive on `/t/[theatre]`.
  - Rollback: adjust `openBeforeShowMinutes` back to `10` in `/admin/settings`.
- **Test checklist:**
  - Manual: Set `openBeforeShowMinutes = 120`, verify an upcoming show opens 2 hours early; scan the Lobby QR (`/t/[theatre]`), pick Screen 2, and complete an order.
  - Automated: Verify `resolveScreenState` selects the right `activeShowId` when multiple shows exist on the same screen.
- **Effort:** Small–Medium (1–3 days)
- **Dependencies:** None.

---

## Step 5: Seat Validation (Row/Seat Ranges per Screen and General-Admission/Zone Option)

- **Status:** Not started
- **Why it matters:** Typos in the seat field (like `"12345"` or `"front"`) confuse staff if they need to locate a guest, while single-screen/open-seating halls don't have numbered rows at all. Validating real row/seat ranges (or allowing a zone like `"Balcony"` / `"Stalls"`) prevents invalid entries without blocking open-seating theaters.
- **Current state:**
  - `CreateOrderSchema` and `UpdateOrderStatusSchema` in `src/lib/types.ts` accept any string `seatNumber` from 1–20 characters (`orders.seat_number`).
  - `screens` in `src/lib/db/schema.ts` has no seating layout, row/seat bounds, or general-admission mode.
  - `src/app/t/[theatre]/s/[screen]/cart/CartClient.tsx` renders a plain text input for `seatNumber`.
- **Proposed change:**
  - Add per-screen seating configuration to `screens` (e.g., `seatingMode: "free_text" | "validated" | "zones"`, `rowRange` like `A-P`, `maxSeatNumber` like `24`, or `zones` like `["Balcony", "Gold", "Stalls"]`).
  - Validate `seatNumber` against that screen's rule on both `CartClient.tsx` (helpful inline picker/hint) and `createOrder` in `src/lib/data.ts` (server enforcement).
- **Files likely affected:**
  - `src/lib/db/schema.ts` (**MODIFY**)
  - `src/lib/types.ts` (**MODIFY**)
  - `src/lib/data.ts` (**MODIFY**)
  - `src/app/api/screens/route.ts` (**MODIFY**)
  - `src/app/admin/screens/page.tsx` (**MODIFY**)
  - `src/app/t/[theatre]/s/[screen]/cart/CartClient.tsx` (**MODIFY**)
- **Database changes:**
  - Add `seatingMode: text("seating_mode").notNull().default("free_text")` and `seatingConfig: jsonb("seating_config")` to `screens` in `src/lib/db/schema.ts`.
  - Generate and apply migration in `drizzle/`.
- **New services, packages, or env variables needed, and approximate cost:**
  - None (₹0).
- **Risks:**
  - Overly strict regex/validation could block legitimate odd seat labels (e.g., wheelchair spaces `"WC-1"` or couple sofas `"S1"`) if Admin enters the wrong range.
- **Safe rollout:**
  - Default `seatingMode` to `"free_text"` so existing screens work identically until an Admin explicitly enables `"validated"` or `"zones"` per screen.
  - Rollback: switch `seatingMode` back to `"free_text"` in `/admin/screens`.
- **Test checklist:**
  - Manual: Configure Screen 1 as `A-M`, `1-20` and verify `"Z99"` is rejected while `"J-12"` / `"J12"` succeeds; configure Screen 2 as zones (`Balcony`, `Stalls`) and verify zone pills appear in Cart.
  - Automated: Unit test seat parser/validator edge cases (`J12`, `J-12`, `A1`, invalid rows).
- **Effort:** Medium (2–3 days)
- **Dependencies:** None.

---

## Step 6: Multi-Theater Tenancy (`theatre_id` Across Tables, Replacing Single `settings.id = 1`)

- **Status:** Not started
- **Why it matters:** Right now the database only supports one cinema (`settings` row `id = 1`). To onboard multiple paying theater clients on the same deployment, every theater needs isolated menus, screens, orders, staff logins, and owner/admin dashboards.
- **Current state:**
  - `settings` in `src/lib/db/schema.ts` uses `id: integer("id").primaryKey().default(1)`.
  - `screens`, `shows`, `menuItems`, `orders`, and `auditLog` have **no** `theatreId` foreign key column.
  - `src/app/api/admin/login/route.ts`, `src/app/api/owner/login/route.ts`, and `src/app/api/staff/login/route.ts` read a single global theater (`ADMIN_EMAIL` / `OWNER_EMAIL` env vars or single `settings` row), and `src/lib/auth.ts` `SessionPayload` only stores `{ role, sub }` without `theatreId`.
- **Proposed change:**
  - Create a `theatres` table (or convert `settings` into `theatres` with `id` / `slug`), and add `theatreId` to `screens`, `shows`, `menu_items`, `orders`, and `audit_log` (plus per-theater `users` or `theatre_accounts` for Admin/Owner login).
  - Scope every query and mutation in `src/lib/data.ts` (`getMenu`, `createOrder`, `listOrders`, `getOwnerSummary`, `updateSettings`, etc.) by `theatreId` / `theatreSlug`.
  - Include `theatreId` inside the signed JWT `SessionPayload` (`src/lib/auth.ts`) so an Admin/Staff/Owner for Theatre A can never read or modify Theatre B's orders, refunds, or menu.
- **Files likely affected:**
  - `src/lib/db/schema.ts` (**MODIFY**)
  - `src/lib/auth.ts` (**MODIFY**)
  - `src/lib/data.ts` (**MODIFY**)
  - `src/lib/types.ts` (**MODIFY**)
  - `src/app/api/admin/login/route.ts` (**MODIFY**)
  - `src/app/api/owner/login/route.ts` (**MODIFY**)
  - `src/app/api/staff/login/route.ts` (**MODIFY**)
  - `src/app/api/orders/route.ts` (**MODIFY**)
  - `src/app/api/orders/[id]/route.ts` (**MODIFY**)
  - `src/app/api/menu/stock/route.ts` (**MODIFY**)
  - `src/app/api/screens/route.ts` (**MODIFY**)
  - `src/app/api/settings/route.ts` (**MODIFY**)
  - `src/app/api/owner/summary/route.ts` (**MODIFY**)
  - `src/app/api/webhooks/razorpay/route.ts` (**MODIFY**)
  - `drizzle/rls-policies.sql` (**MODIFY**)
- **Database changes:**
  - Add `theatres` table (or `theatre_id` PK on `settings`) and `theatre_accounts` table.
  - Add `theatre_id` column + composite indexes (`uq_orders_token_scope` scoped by `theatre_id`, `screens` PK changed from `screen_number` to `(theatre_id, screen_number)`).
  - Backfill existing rows to the default theater (`id = 1` / `"grand-cinema"`), then enforce `NOT NULL`.
- **New services, packages, or env variables needed, and approximate cost:**
  - None required if using shared Razorpay Route/platform keys; if each theater uses separate Razorpay credentials, store encrypted keys per theater (or Razorpay Route linked account IDs).
- **Risks:**
  - **Highest-risk step:** Missing a `WHERE theatre_id = ...` filter in any API route or Realtime subscription could leak one theater's orders/revenue to another theater.
  - Changing `screens.screen_number` from global primary key to `(theatre_id, screen_number)` requires careful migration so `shows.screen_number` foreign keys don't break.
  - Razorpay webhook (`POST /api/webhooks/razorpay`) must resolve the order's `theatreId` from `orderId` / `razorpayOrderId` without relying on a session cookie.
- **Safe rollout:**
  - Deploy in 2 sub-phases: (a) add `theatre_id` nullable + backfill to default theater + dual-write, then (b) enforce `theatre_id` scoping in `data.ts` + JWTs and switch `NOT NULL`.
  - Test thoroughly on a cloned staging DB before running migration on production.
- **Test checklist:**
  - Manual: Create Theatre A and Theatre B, verify `/t/theatre-a/s/1` and `/t/theatre-b/s/1` show separate menus/screens, and verify Theatre A Admin cannot view or refund Theatre B orders.
  - Automated: Cross-tenant authorization tests for every `/api/orders`, `/api/menu/stock`, `/api/screens`, `/api/settings`, and `/api/owner/summary` route.
- **Effort:** Large (7–12 days)
- **Dependencies:** Complete Steps 1–5 first (or freeze schema changes while migrating tenancy).

---

## Step 7: Smaller Items (Low-Brightness Toggle, Per-Show/Screen Menus, Redis Rate Limiting, SaaS Pricing Model)

- **Status:** Not started
- **Why it matters:** These four focused upgrades polish the in-hall experience, support specialized screen menus (like VIP/IMAX snacks), protect multi-server deployments against abuse, and add clear per-theater SaaS billing rules.
- **Current state:**
  - **Low-brightness toggle:** `src/app/globals.css` uses a fixed dark palette (`#050606`); no extra dim/AMOLED toggle exists.
  - **Per-show / per-screen menus:** `menu_items` in `src/lib/db/schema.ts` has no screen or show filter; `getMenu` (`src/lib/data.ts`) returns the same active menu for all screens.
  - **Redis rate limiting:** `src/lib/rate-limit.ts` (`checkRateLimitAsync`) already supports Upstash Redis REST (`UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`), falling back to in-memory `buckets` when unset.
  - **Pricing model:** Only `settings.platformFeeBps` (`platformFeeRate` in `src/lib/types.ts`) exists for per-order customer fee calculation; no SaaS subscription/commission ledger exists.
- **Proposed change:**
  1. **Low-brightness toggle:** Add a subtle "Dim Screen" toggle in the customer `Header` (`src/components/Header.tsx`) that lowers contrast/opacity (`data-dim="true"` in `src/app/globals.css`) and persists in `localStorage`.
  2. **Per-screen / per-show menus:** Add optional `screenNumbers: jsonb` (or `showIds: jsonb`, `null` = all screens) on `menu_items`, editable in `/admin/menu` and filtered in `getMenu()`.
  3. **Redis rate limiting for multi-instance deploys:** Provision Upstash Redis (or self-hosted Redis adapter in `src/lib/rate-limit.ts`) when scaling beyond 1 Node process, and surface Redis health in `/api/health`.
  4. **SaaS pricing model:** Define per-theater billing plans (`free_pilot`, `per_order_commission`, `monthly_flat`) and monthly invoice summaries in `/owner` or a super-admin view (building on Step 6's `theatres` table).
- **Files likely affected:**
  - `src/components/Header.tsx` (**MODIFY**)
  - `src/app/globals.css` (**MODIFY**)
  - `src/lib/db/schema.ts` (**MODIFY**)
  - `src/lib/data.ts` (**MODIFY**)
  - `src/app/api/menu/stock/route.ts` (**MODIFY**)
  - `src/app/admin/menu/page.tsx` (**MODIFY**)
  - `src/lib/rate-limit.ts` (**MODIFY**)
  - `src/app/api/health/route.ts` (**MODIFY**)
  - `src/app/owner/OwnerClient.tsx` (**MODIFY**)
- **Database changes:**
  - Add `screenNumbers: jsonb("screen_numbers").$type<number[] | null>()` to `menu_items`.
  - Add `saasPlan` / `saasBillingMeta` to `theatres` / `settings` (if implementing SaaS billing in-app).
  - Generate and apply migration in `drizzle/`.
- **New services, packages, or env variables needed, and approximate cost:**
  - Upstash Redis (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`): Free tier ($0 up to 500k commands/month; ~$0.20 per 100k commands beyond).
- **Risks:**
  - Per-screen menu filtering must also be enforced inside `createOrder` (`src/lib/data.ts`) so a crafted request cannot order an IMAX-only item for Screen 1.
  - Dim mode must keep text readable and buttons clearly tappable (`44px` targets).
- **Safe rollout:**
  - Roll out each sub-item independently: `screenNumbers = null` keeps all items visible everywhere; dim mode defaults to `off`; Redis rate limiting activates only when env vars are present.
- **Test checklist:**
  - Manual: Toggle Dim Mode on mobile (`390px`) and verify readability; restrict an item to Screen 2 and confirm it appears on `/t/[theatre]/s/2` but not `/s/1`; verify `/api/health` and rate-limit `429` across 2 processes with Redis.
  - Automated: Unit test `createOrder` rejecting an item restricted to another screen.
- **Effort:** Medium (3–5 days total; ~0.5–1.5 days per sub-item)
- **Dependencies:** Sub-item 4 (SaaS pricing model) depends on **Step 6** (Multi-theater tenancy); sub-items 1–3 have no dependencies.
