# Project rules: Theatre QR Snack Ordering

Product: moviegoers scan a QR code, order snacks, pay by UPI, get a token, and collect pre-packed orders at the interval. Staff use a live dashboard. Admins manage menu, QR codes and settings.

## Stack
- Next.js (App Router), TypeScript, Tailwind CSS. Animation: Motion (import from motion/react) by default, GSAP only where design/animation-stack.md allows. Later: Supabase (Mumbai region), Vercel, Cashfree or Razorpay.

## Design
- design/reference/*.html is the STRUCTURE guide: screens, flows, states and content. design/tokens.md holds the starting values and may be replaced by a better visual direction.
- Visual identity follows .agents/skills/frontend-design/SKILL.md, behaviour and motion follow .agents/skills/apple-design/SKILL.md, and design/brief.md decides any conflict. Use the /redesign workflow: propose directions, wait for approval, then build.
- Define colours and fonts as Tailwind theme tokens. Never hard-code hex values in components.
- Mobile first (390px). Minimum touch target 44px. Use real <button>, <label>, <input> elements with accessible labels.
- Placeholders like [price] in the reference are fake. Render real data.

## Architecture
- All data goes through src/lib/data.ts (getMenu, createOrder, getOrder, ...). Use fake data for now so Supabase can replace it later without changing screens.
- Never calculate final prices, payment status or tokens in the frontend. The server will do that.
- Shared types in src/lib/types.ts. Validate requests with Zod.
- Error codes: SOLD_OUT, ORDERING_CLOSED, INVALID_QR, PAYMENT_FAILED, PAYMENT_PENDING. Each maps to a failure screen.
- Use an idempotency key on every checkout request.
- Never cache stock or order status.
- Never put secrets in code. Use .env.local.

## Working style
- Make small changes, one screen or component at a time, and explain each one.
- Do not install extra libraries without saying why.

## Frontend rules
Read design/frontend-rules.md before every task and follow it. Key points: no money or status decisions in the browser, one idempotency key per checkout, "unknown" payment is the pending screen not the failed screen, money in integer paise, e-bill links use the public ID, fixed error codes mapped in one place, polling with a refetch fallback, visible loading and error states.
