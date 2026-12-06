# Prompts to paste into Antigravity, in order
Check each result in the browser and commit with Git before the next prompt.

1. Foundation: "Read GEMINI.md and design/tokens.md. Set up the Tailwind theme tokens, load Oswald and Inter with next/font, and build shared components in src/components: Button, Card, Stepper, TokenTicket, StatusTimeline, Header. Match design/reference/."
2. Data layer: "Read design/frontend-rules.md. Create src/lib/types.ts (including the error codes and formatRupees) and src/lib/data.ts with fake data for menu items, orders and order statuses. Export getMenu, createOrder, getOrder."
3. Menu and cart: "Build design/reference/01-menu.html and 02-cart.html as real pages using the data layer. Keep cart state in React."
4. Payment and e-bill: "Build 03-payment, 04, 05 and 06 as real pages. Create one idempotency key per cart and reuse it on retries, disable Pay after the first tap, and poll the order status every 3 to 5 seconds. Simulate packing -> ready with a timer for now."
5. Failure screens: "Build 07 to 13 and map each error code to its screen."
6. Staff: "Build 20 to 23 with fake orders. Mark ready and handed over should update the same fake data."
7. Admin: "Build 30 to 34 with fake data."
