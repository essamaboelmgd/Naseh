# Roadmap

Each phase ships server + web + mobile together, with tests, and waits for the owner's go-ahead before the next one starts.

Deploying to your own server (pm2, nginx, Android build): [DEPLOY.md](DEPLOY.md).

Status: ✅ done and approved · 🔨 in progress · ⏳ waiting for approval · ⬜ not started

| # | Phase | Status |
|---|---|---|
| 1 | Foundation, design system, sign-in, subscriptions core, admin console | ✅ |
| 2 | Accounts, transactions, home dashboard | ✅ |
| 3 | Budgets, obligations, subscriptions tracking, installments, credit cards | ✅ |
| 4 | Debts, people ledger, bill splitting (public link) | ⏳ |
| 5 | Goals, financial plan, health score, safe-to-spend | ⏳ |
| 6 | Net worth: gold, EGX stocks, certificates, real estate, crypto, price alerts | ⏳ |
| 7 | Smart capture: Android SMS, iOS Shortcuts link, statement import, receipts, voice | ⏳ |
| 8 | Ask Naseh (Gemini on the server, confirm-then-execute, undo) | ⏳ |
| 9 | Telegram bot | ⏳ |
| 10 | Family, tasks and appointments, daily review and streak, push notifications | ⏳ |
| 11 | Settings, export, dark mode, English, offline sync, paid plans checkout | ⏳ |
| 12 | Landing page (prerendered), legal pages, security review, iOS build | 🔨 |

## Phases 11 and 12 scope

- [Phase 11 owner tests](PHASE-11-TESTING.md) cover preferences, exports, deletion and reviewed offline drafts. Translation and dark mode coverage still need device review. Real checkout remains disabled until a payment provider is configured.
- [Phase 12 owner tests](PHASE-12-TESTING.md) cover the public landing and information pages, static hosting and mobile builds. [Deployment](PHASE-12-DEPLOY.md) explains unsigned iOS builds and signing. Legal copy and contact details need owner approval before launch. The final financial and security review remains open.

## Phase 10 scope

Owner test guide: [PHASE-10-TESTING.md](PHASE-10-TESTING.md).

- **Server** — tasks and appointments, optional reminders and budget reservations, daily reviews with a Cairo-date streak, in-app notifications, opt-in family spending and single-use invitations.
- **Web and mobile** — organizer, family, daily review, notification screens and settings for device push. The screens follow the Figma frames and use the shared design components.
- **Operations** — browser and native push use a separate PM2 worker. Live delivery requires provider credentials and device permission. Setup is in [DEPLOY.md](DEPLOY.md).

## Phase 9 scope

Owner test guide: [PHASE-9-TESTING.md](PHASE-9-TESTING.md). Telegram linking, account summaries, income, expenses, same-currency transfers, confirmation, undo and opt-in daily summaries are implemented. Commands for recording debts, tasks and appointments remain pending. Live testing requires a bot token and public HTTPS endpoint.

## Phase 8 scope

Owner test guide: [PHASE-8-TESTING.md](PHASE-8-TESTING.md). The assistant shares a previewed financial summary and limited account/category details only after consent. It can propose income or expenses for explicit confirmation and undo unchanged records. Optional history can be cleared. Gemini requires a server-side key and was tested with a mock.

## Phase 7 scope

Owner test guide: [PHASE-7-TESTING.md](PHASE-7-TESTING.md).

- **Server** — stage and review capture candidates, preview explicit bank messages, and extract bounded text PDF or single-sheet XLSX files. Import requires column mapping and separate transaction confirmation.
- **Web and mobile** — review queue and CSV/PDF/XLSX import. Mobile also supports device voice and receipt capture, shared text, and an explicitly authorized Android bank SMS scan.
- **Limits** — scanned PDFs require manual entry. Native camera and speech interfaces depend on the device. Android SMS permission may need Google Play approval. Telegram and external provider credentials remain deferred.

## Phase 6 scope

Owner test steps are in [MASTER-TESTING.md](MASTER-TESTING.md#٦--صافي-الثروة-والأصول). Financial formulas and assumptions are in [PHASE-6-SERVER-NOTES.md](PHASE-6-SERVER-NOTES.md).

- **Server** — holdings, market quotes, alerts, net-worth snapshots and optional account-linked purchases and sales. Quotes are entered manually by an admin until a feed is connected.
- **Web and mobile** — net worth, gold, investments, asset details, trades and alerts, based on the Figma screens.
- **Operations** — schedule the snapshot job as described in [DEPLOY.md](DEPLOY.md). Certificates and manual assets currently need separate account reconciliation. Linked trade reversal and request idempotency remain open.

## Phase 5 scope

Owner test guide: [PHASE-5-TESTING.md](PHASE-5-TESTING.md).

- **Server** — goals with deposits, withdrawals, completion, archive and the free-plan quota of 2; financial plan (strategy, expected income, emergency fund, timeline); health score; safe-to-spend.
- **Web** — goals list and detail, plan, health score and safe-to-spend on home.
- **Mobile** — goals and plan screens, health score and safe-to-spend on home.
- **Known gaps** — goal deposits do not move account balances (envelope model); «اسأل ناصح» and share banners are «قريبًا»; the debts pillar amount and plan updated-date have no API field.

## Phase 4 scope

Owner test guide: [PHASE-4-TESTING.md](PHASE-4-TESTING.md).

- **Server** — people ledger with aliases and merge, debts with partial payments and settle all/selected, bill splits with a public share link; debt money moves balances without counting as spending.
- **Web** — debts, people, printable statement, split builder, public `/s/:token` page.
- **Mobile** — debts tab in planning, person and statement screens, split builder.

## Phase 3 scope

Owner test guide: [PHASE-3-TESTING.md](PHASE-3-TESTING.md).

**Server**
- Budgets for one or more expense categories, weekly or per salary-day month: spent, remaining, status (on track / near / over), daily allowance, last 6 periods. Free-plan quota enforced.
- Recurring payments of three kinds (bill, subscription, installment): pay (records the expense), paid outside, skip, undo; overdue and due-soon status, monthly equivalent, installment progress, calendar, and subscriptions suggested from repeated expenses.
- Credit cards: statement day, due day, minimum payment, utilization.
- Dashboard: upcoming payments and the busiest budgets.

**Web** — budgets and detail, recurring payments with a month calendar, card summary, home cards, «المزيد» on the mobile bar.

**Mobile** — planning hub (budgets + recurring), card summary, home cards; settings moved to the home app bar.

## Phase 2 scope

Owner test guide: [PHASE-2-TESTING.md](PHASE-2-TESTING.md). Static web hosting: [DEPLOY-WEB.md](DEPLOY-WEB.md).

**Server**
- Accounts: cash, bank, e-wallet, credit card, savings; a catalog of Egyptian banks and wallets; balances computed from the opening balance and every transaction (never stored); archive, delete, adjust to the real balance (recorded outside the stats), 30-day balance history.
- Categories: a personal copy of the defaults for every user, custom categories, one level of subcategories; "other" and "fees" are protected; deleting a category moves its transactions.
- Transactions: expense, income, transfer (fee, different currencies), refund (partial or full), edit and delete, search (Arabic or English digits), filters, totals, bulk delete and recategorize. The free plan sees 90 days back.
- Suggested InstaPay fee: 0.1%, at least 0.50, at most 20 pounds.
- Dashboard: the month starts on the salary day (Cairo time), spending and income against the same point last month, daily running totals, top categories.
- Admin console counts accounts and transactions.
- `COOKIE_SAME_SITE` so the web can be hosted on its own domain.

**Web**
- Dashboard, transactions (filters, search, day groups, detail panel, bulk actions), record dialog, accounts and account detail.
- `.htaccess` and `_redirects` for static hosting.

**Mobile**
- Home, transactions, transaction detail, record sheet, accounts, account detail; bottom navigation with a centre + button.

## Phase 1 scope

Progress: ✅ approved.

**Server**
- Workspace, TypeScript, lint, format, OpenAPI generated from Zod schemas.
- PostgreSQL through Prisma. Local and test databases run from `embedded-postgres`, no Docker.
- Sign-in with phone number + one-time code. Codes are hashed, expire in 5 minutes, allow 5 attempts, and are rate-limited per phone and per IP. In development the code is printed to the server log.
- Google sign-in (ID token verified against Google's keys) when `GOOGLE_CLIENT_IDS` is set.
- Access token (15 min, JWT) + rotating refresh token (30 days, stored hashed, reuse detection revokes the whole family).
- Profile: name, preferred currency, salary day; onboarding completion.
- Subscriptions: plans (Free, Premium, Family), 7-day Premium trial once per user, plan limits ("entitlements") enforced by a middleware, cancel at period end, lazy expiry.
- Admin: role stored in the database (no hard-coded emails), granted with a CLI command. Overview stats, user search, user detail, change plan, suspend, audit log of every admin action.

**Web**
- Tokens, fonts, RTL, component library matching Figma.
- Sign-in (W1) with phone + code, onboarding (W2), app shell with sidebar, subscription page, admin console.

**Mobile**
- Theme from the same tokens, RTL, components.
- Welcome, phone sign-in, code, profile setup, 6-digit PIN (hashed in secure storage) + biometric unlock, home shell, subscription screen.

**Tooling**
- `.env.example` everywhere, GitHub Actions CI (server, web, mobile; APK artifact for testing on a phone).

## Later, not forgotten
- Paymob checkout for paid plans (phase 11). Until then plans are granted by trial or by the admin.
- Apple sign-in needs an Apple Developer account; wired in phase 12.
- An SMS provider for real one-time codes before launch.
- The Android test build allows plain `http://` so a phone can reach the API on the owner's computer. Turn that off for the store build (phase 12 security review).
- The old app's Gemini key was shipped inside its client code; rotate it before phase 8 and keep the new one in `server/.env` only.
