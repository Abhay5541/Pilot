# Frontend rules (build these in from the start)

Applies to every screen. Cheap now, painful to change later.

## Do now
1. **No money or status decisions in the frontend.** Show server numbers. Never mark an order paid in the browser. All data goes through `src/lib/data.ts` (`getMenu`, `createOrder`, `getOrder`, ...), never straight to a database or API from a screen.
2. **Idempotency key on checkout.** Generate one UUID when the cart opens and send it with `createOrder()`. Reuse the same key on every retry. Make a new key only for a genuinely new cart. Disable the Pay button the moment it is tapped.
3. **"Unknown" is its own state.** If the payment result does not come back, show the pending screen, never "payment failed". The failed screen is only for the server code `PAYMENT_FAILED`.
4. **Money as integer paise** (Rs 150 = 15000). Format only for display, in one helper `formatRupees()`.
5. **E-bill links use the order's public ID** (an unguessable string), never the token number.
6. **Error codes in one place.** Define `SOLD_OUT`, `ORDERING_CLOSED`, `INVALID_QR`, `PAYMENT_FAILED`, `PAYMENT_PENDING` in `src/lib/types.ts` and map each to its screen in one function.
7. **Live status with fallback.**
   - E-bill page: poll every 3 to 5 seconds, slower when the tab is hidden.
   - Staff dashboard: refetch the full list on reconnect and when the tab becomes visible. Show "last synced" time.
   - With fake data, simulate this with a timer using the same code path.
8. **Bad network is visible.** Every screen has loading, error and "retrying" states. Keep the cart in React state and in `localStorage` so a refresh does not empty it (wrap storage access in try/catch).
9. **Keep pages light.** Small images, few libraries, animate only transform and opacity. Target mid-range Android phones on weak data.
10. **Staff screens favour speed.** Large tap targets, no entrance animations, optimistic buttons (show "Ready" immediately, roll back if the server refuses).

## Defer
Retry queues, caching the menu (never cache stock or order status), browser error monitoring (add Sentry at go-live), language switcher, SMS/WhatsApp e-bills.

## Skip
State-management libraries, GraphQL, tRPC, OpenAPI, offline-first sync, a custom WebSocket client.
