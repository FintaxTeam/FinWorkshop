---
name: finworkshop-qa-flow
description: Automated 5-phase QA, E2E testing, and human-in-the-loop review workflow for FinWorkshop (Public site, Auth/Admin, Quotations/BOM, Workshop/Inventory, Invoices/Tax CQT, Bank Reconciliation, Reports, and Odoo 16 sync). Use when asked to test the whole FinWorkshop web app, run full logic QA, or verify all roles before release/defense.
---

# FinWorkshop Full-Stack QA & Review Flow

Use this workflow whenever auditing, testing, and verifying all business logic and UI flows of FinWorkshop. Always follow the phases in order and pause at **Phase 3 (Review Gate)** before modifying code unless the user explicitly asked for autonomous auto-fix.

## Phase 0 — Preflight & Environment Health Check
Run these checks in parallel before testing any feature:
1. **TypeScript & Production Build**:
   - `npm --workspace apps/web-client run build` (`tsc -b && vite build`) — must exit `0`.
2. **Service Health Checks**:
   - Middleware API: `GET http://localhost:3001/api/health`
   - Mock Tax Portal: `GET http://localhost:4000/`
   - Web Client: `http://localhost:5173/`
   - PostgreSQL (`127.0.0.1:5433/finworkshop`) & Odoo 16 (`127.0.0.1:8070`) status via `/api/health` or `/api/admin/system-status`.
3. If any required local service is down, report which service is stopped and ask whether to start it before proceeding.

## Phase 1 — Automated Backend, Accounting & RBAC Tests
Execute existing backend verification scripts and API-level checks:
1. Run workflow & finance tests:
   - `npm --workspace apps/middleware-api run test:workflows`
   - `node apps/middleware-api/test-finance-statement.js`
   - `npm --workspace apps/middleware-api run test:odoo-contract` (only if Odoo is online)
2. **API RBAC Negative Tests** (verify `403 Forbidden`):
   - Login as `warehouse.workflow@fintax.demo` and `workshop.workflow@fintax.demo` (`FinTax@2026`).
   - Confirm they are **blocked** from reading/writing `/api/invoices`, `/api/transactions`, `/api/payments`, `/api/quotations`, and `/api/reports`.
3. **Accounting Period Lock Test**:
   - Verify mutating records dated inside a `LOCKED` period returns a clear business error (`400`/`409`).

## Phase 2 — Live Browser E2E Flows (5 Roles)
Delegate live UI verification to the `browser` subagent (using `Model: "flash"` for speed and quota efficiency). Split into 5 focused journeys:

### Flow A — Public Site, Contact & Admin (`ADMIN`)
- Visit `/` → check GSAP scroll/hover interactions, no console errors, no broken images.
- Visit `/lien-he` → submit inquiry → receive reference code.
- Login as `admin@fintaxauto.space` → verify `/admin` shows the inquiry, service statuses, and workshop/user lists.

### Flow B — Catalog, BOM, 2-Way Quotations & Dashboard (`ACCOUNTANT` + `OWNER`)
- Login as `accountant.workflow@fintax.demo` → create quotation (`DRAFT` → `PENDING_APPROVAL`).
- Login as `owner.workflow@fintax.demo` → verify notification on `/app` Dashboard → approve (`APPROVED`) → mark sent (`SENT`) → customer accept (`ACCEPTED`) & test rejection (`REJECTED`) + revision.
- Click **Xuất / In → In giấy tờ / PDF** → verify new tab opens cleanly without freezing the original tab.

### Flow C — Production Orders & Inventory (`WAREHOUSE` + `WORKSHOP`)
- Convert an `ACCEPTED` quotation to a production order in `/workshop`.
- Login as `warehouse.workflow@fintax.demo` → verify `WorkerHome` renders → record stock issue (`ISSUE`), return (`RETURN`), and waste (`WASTE`) linked to the order.
- Login as `workshop.workflow@fintax.demo` → update stage, progress `%`, and labor hours → complete order.
- Verify direct URL navigation to `/invoices` or `/reports` redirects/blocks unauthorized roles.

### Flow D — Invoices, Mock Tax CQT & Bank Reconciliation (`ACCOUNTANT`)
- Create an `OUTPUT` sales invoice → click **Cấp mã hóa đơn** → verify `Mã CQT` (`C26-...`) is generated.
- Paste `Mã CQT` into `http://localhost:4000` (or `/tax-portal/`) → confirm invoice details match 100%.
- Create payment in `/transactions` or `/payments` → allocate partially (50%) then remaining (50%) → verify status transitions `UNPAID → PARTIAL → PAID`.
- Open `/reconciliation` → test CSV/XLSX statement preview, duplicate detection, and matching.

### Flow E — 7 Accounting Reports, Period Lock & Odoo Sync (`OWNER`)
- Open `/reports` → switch across all 7 books, change date range, export Excel (`.xlsx`).
- Open `/settings` → check Odoo sync status & retry queue; test locking/unlocking an accounting period.

## Phase 3 — Review Gate (Stop & Present Report)
Before editing code, present a structured QA report to the user grouped by severity:
- **P0 — Blocker**: Crashes, 500 errors, frozen UI, broken auth/RBAC, data loss.
- **P1 — Logic / Calculation**: Wrong totals, VAT/tax mismatch, stock or receivable drift, broken state transitions.
- **P2 — UI / UX Polish**: Layout overflow, misleading labels, missing loading/error states, console warnings.

Include for each issue:
- `ID`, `Flow/Role`, `Exact File/Endpoint`, `Repro Steps`, `Expected vs Actual`.
- Ask the user: *"Bạn muốn sửa hết P0 + P1, chọn từng mã lỗi, hay chạy tiếp vòng kiểm tra khác?"*

## Phase 4 — Targeted Fix & Regression Re-Test
After the user approves which issues to fix:
1. Implement minimal, clean fixes for the approved items only.
2. Re-run `npm --workspace apps/web-client run build` and the exact failing backend/browser checks from Phase 1–2.
3. Confirm zero regressions and output a final **Sign-Off Summary** (Passed / Fixed / Remaining).
