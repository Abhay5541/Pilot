# Screens, routes and states

Reference HTML for each screen is in design/reference/. Open them in a browser to compare.

## Customer (mobile)
| File | Route | Notes |
|---|---|---|
| 01-menu | /t/[theatre]/s/[screen] | QR link target. Tabs, combo banner, item grid, sold-out state, cart bar |
| 02-cart | /t/[theatre]/s/[screen]/cart | Steppers, pickup choice (before/during interval), phone, bill |
| 03-payment | /t/[theatre]/s/[screen]/pay | UPI apps, UPI ID, hold timer |
| 04-ebill-packing | /order/[id] | status = packing |
| 05-ebill-ready | /order/[id] | status = ready (green ticket) |
| 06-ebill-collected | /order/[id] | status = collected, token struck, cannot reuse |
| 07-payment-failed | /order/[id]/failed | retry keeps cart |
| 08-payment-pending | /order/[id]/pending | poll status until confirmed |
| 09-find-order | /find | by phone number, masked results |
| 10-ordering-closed | /closed | error ORDERING_CLOSED |
| 11-invalid-qr | /invalid | error INVALID_QR |
| 12-item-sold-out | cart state | error SOLD_OUT, remove item and continue |
| 13-refunded | /order/[id] | status = refunded |

## Staff (tablet)
20-staff-login (/staff/login), 21-staff-dashboard (/staff), 22-staff-search (/staff/search), 23-staff-uncollected (/staff/uncollected)

## Admin (desktop)
30-admin-login (/admin/login), 31-admin-menu (/admin/menu), 32-admin-qr (/admin/qr), 33-admin-settings (/admin/settings), 34-admin-reports (/admin/reports)

## Order status lifecycle
pending_payment -> paid -> packing -> ready -> collected. Also cancelled/refunded.
