# Frontend Audit Report (All 27 Pages)

**Project:** Theatre QR Snack Ordering (`MVP`)  
**Audit Date:** 2026-12-09  
**Build & Typecheck Verification:** `npx tsc --noEmit` (0 errors) and `npm run build` (exit code 0, all 36 static/partial-prerender routes generated)

This report audits all **27 routes** across **Client, Failure & Policy (13)**, **Kitchen / Staff (5)**, and **Admin (9)** for:
1. **Settings & Dynamic Data Propagation** — verifying Admin Settings (`name`, `gstNumber`, `taxRate`, `platformFeePaise`, `supportPhone`, `cutoffBeforeIntervalMinutes`, `pauseAllOrdering`, `screenCount`, `screenTokenPrefixes`, `staffPin`) and live API data update every screen without hardcoded leftovers.
2. **Animation Uniformity & Reduced Motion** — verifying consistent pill transitions (`0.32s` spring), expandable form panels (`0.28s` spring), tactile button press (`whileTap` / `active:scale`), and `useReducedMotion()` support.

---

## Summary Table (All 27 Routes)

| # | Role | Route | Page / Client Files | Settings & Live Data | Animations & Reduced Motion | Status |
|---|---|---|---|---|---|---|
| 1 | Client | `/` | `src/app/page.tsx` | Live `Header` + `<TheatreNameText />` footer + live `TokenTicket` | `HowItWorksShowcase` directional slide (`0.36s`), `TokenTicket` 3D tilt, CTA `active:scale-[0.98]` | Verified |
| 2 | Client | `/t/[theatre]/s/[screen]` | `src/app/t/[theatre]/s/[screen]/page.tsx`, `MenuClient.tsx` | Live `getMenu`, `pauseAllOrdering`, `cutoffBeforeIntervalMinutes`, dynamic screen routing | `0.32s` category/diet pills, directional grid slide, `0.32s` sheets, `useReducedMotion()` guards | Verified |
| 3 | Client | `/t/[theatre]/s/[screen]/cart` | `src/app/t/[theatre]/s/[screen]/cart/page.tsx`, `CartClient.tsx` | Live `taxRate`, `platformFeePaise`, `getMenu`, `idempotencyKey` | `<Button>` `whileTap`, `RollingRupees` counter, `active:scale-[0.96]` clear cart, `0.25s` spring | Verified |
| 4 | Client | `/t/[theatre]/s/[screen]/pay` | `src/app/t/[theatre]/s/[screen]/pay/page.tsx`, `PayClient.tsx` | Live `order.taxRate`, `order.platformFeePaise`, `order.gstNumber`, `order.totalPaise` | `<Button>` `whileTap` (`0.97`), live UPI countdown | Verified |
| 5 | Client | `/order/[id]` | `src/app/order/[id]/page.tsx`, `OrderClient.tsx` | Live `order.gstNumber`, `order.taxRate / 2` (CGST/SGST), `order.platformFeePaise`, `useSupportPhone()`, 3.5s/10s polling | `TokenTicket` 3D tilt & entrance, `StatusTimeline`, `active:scale-[0.97]` print button | Verified |
| 6 | Client | `/order/[id]/pending` | `src/app/order/[id]/pending/page.tsx` | Live `Header` (`brandIcon`), `/api/orders/[id]` 3.5s polling | Rotating gold spinner (`1.1s` linear), `<Button>` `whileTap` | Verified |
| 7 | Client | `/order/[id]/failed` | `src/app/order/[id]/failed/page.tsx` | Live `order.theatreName`, `order.totalPaise`, `<SupportPhoneText />` | `AnimatedStateIcon` error draw, `active:scale-[0.98]` retry CTA | Verified |
| 8 | Client | `/find` | `src/app/find/page.tsx` | Live `/api/orders/find` lookup by phone | `whileTap` (`0.985`) with `useReducedMotion()`, `<Button>` `whileTap` | Verified |
| 9 | Client | `/closed` | `src/app/closed/page.tsx` | Live `Header` (`brandIcon` → `useTheatreName()`) | `AnimatedStateIcon` clock draw, `active:scale-[0.98]` CTA | Verified |
| 10 | Client | `/invalid` | `src/app/invalid/page.tsx` | Live `Header` (`brandIcon` → `useTheatreName()`) | `AnimatedStateIcon` ticket draw, `active:scale-[0.98]` CTA | Verified |
| 11 | Policy | `/terms` | `src/app/terms/page.tsx` | Live `<TheatreNameText />` | Static reading view (`Header` back button `active:scale-95`) | Verified |
| 12 | Policy | `/privacy` | `src/app/privacy/page.tsx` | Live `<TheatreNameText />` | Static reading view (`Header` back button `active:scale-95`) | Verified |
| 13 | Policy | `/refund-policy` | `src/app/refund-policy/page.tsx` | Live `<TheatreNameText />` + `<SupportPhoneText />` | Static reading view (`Header` back button `active:scale-95`) | Verified |
| 14 | Kitchen | `/staff/login` | `src/app/staff/login/page.tsx` | Validates live `staffPin` via `/api/staff/login` | Keypad `whileTap` (`0.92`, `0.14s`), PIN dot spring, `useReducedMotion()` | Verified |
| 15 | Kitchen | `/staff` | `src/app/staff/page.tsx` | Live orders, dynamic `screenCount`, token prefixes, uncollected drawer | `0.32s` screen pills, `layoutId` order transitions (`0.26s`), `active:scale` on drawer actions, `useReducedMotion()` | Verified |
| 16 | Kitchen | `/staff/inventory` | `src/app/staff/inventory/page.tsx` | Live `/api/menu/stock`, low-stock sort (`<= 5`), quick restock | `0.32s` category pills, `0.28s` add-item expand, `active:scale-[0.94/0.95/0.97]`, `useReducedMotion()` | Verified |
| 17 | Kitchen | `/staff/search` | `src/app/staff/search/page.tsx` | Live order search across all statuses | `Accordion` expand, `active:scale-[0.98]` on Handed over | Verified |
| 18 | Kitchen | `/staff/uncollected` | `src/app/staff/uncollected/page.tsx` | Server redirect → `/admin/uncollected` | N/A (redirect) | Redirect |
| 19 | Admin | `/admin` | `src/app/admin/page.tsx` | Server redirect → `/admin/dashboard` | N/A (redirect) | Redirect |
| 20 | Admin | `/admin/login` | `src/app/admin/login/page.tsx` | Live `useTheatreName()` | Card entrance (`0.42s` spring), `whileTap` (`0.98`), `useReducedMotion()` | Verified |
| 21 | Admin | `/admin/dashboard` | `src/app/admin/dashboard/page.tsx` | Live today's revenue, active kitchen count, live screens, refund requests, sortable table | `AnimatedStatValue` counters (`320ms`), `ScrollFade`, `AdminShell` `0.32s` nav pills | Verified |
| 22 | Admin | `/admin/menu` | `src/app/admin/menu/page.tsx` | Live menu CRUD + `Need attention` sort (`<= 5`) + top-banner toggle | `0.32s` category pills, `0.28s` add & edit expands, `active:scale-[0.97]` on Save/Cancel/Edit, `useReducedMotion()` | Verified |
| 23 | Admin | `/admin/screens` | `src/app/admin/screens/page.tsx` | Live screens, shows CRUD, dynamic `cutoffBeforeIntervalMinutes` text | `0.32s` screen pills, `0.28s` add-show expand, `active:scale-[0.95/0.97]`, `useReducedMotion()` | Verified |
| 24 | Admin | `/admin/qr` | `src/app/admin/qr/page.tsx` | Live `useTheatreName()`, dynamic `screenCount`, QR generator | Copy/Check spring icon morph (`0.2s`), `active:scale-[0.97]` action buttons | Verified |
| 25 | Admin | `/admin/reports` | `src/app/admin/reports/page.tsx` | Live Daily/Weekly/Monthly/Custom range revenue, hourly chart, top items + CSV export | `0.32s` range pills, `0.28s` custom-range expand, `0.3s` animated sorting, `active:scale-[0.97]` Export CSV | Verified |
| 26 | Admin | `/admin/uncollected` | `src/app/admin/uncollected/page.tsx` | Live refund-requested queue + AlertDialog confirmation | `0.18s`/`0.14s` AlertDialog backdrop & panel, `active:scale-[0.97]` on Issue/Cancel/Confirm | Verified |
| 27 | Admin | `/admin/settings` | `src/app/admin/settings/page.tsx` | Edits & broadcasts all theatre, billing (`taxRate`, `platformFeePaise`, `gstNumber`, `supportPhone`), cutoff, `pauseAllOrdering`, `screenCount`, `screenTokenPrefixes`, and `staffPin` | `active:scale-[0.97]` Save changes, `active:scale-[0.94]` screen-count steppers | Verified |

---

## Key Audit Fixes Applied

### Part 1: Settings & Dynamic Data Propagation
1. **`/admin/screens` (`src/app/admin/screens/page.tsx`)**: Replaced 3 hardcoded `"15 min"` strings with live `cutoffBeforeIntervalMinutes` fetched from `/api/settings`.
2. **`/order/[id]` (`src/app/order/[id]/OrderClient.tsx`)**: Replaced hardcoded `GSTIN: 29ABCDE1234F1Z5` and `CGST/SGST (2.5%)` in the GST Tax Invoice `<details>` with `order.gstNumber`, `order.taxRate / 2`, `Platform fee`, and live `supportPhone`.
3. **`supportPhone` (`src/components/CartContext.tsx`)**: Exposed `useSupportPhone()` and `<SupportPhoneText />` synced via `/api/settings` and `theatre-settings-updated` events, and surfaced it on `/refund-policy`, `/order/[id]`, and `/order/[id]/failed`.
4. **Landing Page & Ticket (`src/app/page.tsx`, `src/components/TokenTicket.tsx`)**: Updated the footer to `<TheatreNameText />` and `TokenTicket` to resolve `useTheatreName()` when using the default theatre name.

### Part 2: Animation Uniformity & Reduced Motion
1. **Tab & Filter Pills**: Aligned `menu-category-pill` in `MenuClient.tsx` from `0.35s` to `0.32s` (`bounce: 0.12`) to match all Admin and Staff pill tabs.
2. **Expandable Panels**: Aligned inline menu edit (`admin/menu/page.tsx`) and custom date-range bar (`admin/reports/page.tsx`) to `0.28s` (`bounce: 0`) to match `+ Add item` and `+ Add show`.
3. **Tactile Button Press**: Added `active:scale-[0.97]` / `0.95` / `0.98` to previously static buttons in `admin/settings`, `admin/reports`, `admin/uncollected`, `admin/menu`, `admin/screens`, `staff/page`, `staff/search`, and `OrderClient`.
4. **Reduced Motion**: Added `useReducedMotion()` guards to `MenuClient.tsx` (pills, `whileTap`, and bottom sheets) and `find/page.tsx`.
