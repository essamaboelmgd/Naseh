# Roadmap

Each phase ships server + web + mobile together, with tests, and waits for the owner's go-ahead before the next one starts.

Status: ✅ done and approved · 🔨 in progress · ⏳ waiting for approval · ⬜ not started

| # | Phase | Status |
|---|---|---|
| 1 | Foundation, design system, sign-in, subscriptions core, admin console | 🔨 |
| 2 | Accounts, transactions, home dashboard | ⬜ |
| 3 | Budgets, obligations, subscriptions tracking, installments, credit cards | ⬜ |
| 4 | Debts, people ledger, bill splitting (public link) | ⬜ |
| 5 | Goals, financial plan, health score, safe-to-spend | ⬜ |
| 6 | Net worth: gold, EGX stocks, certificates, real estate, crypto, price alerts | ⬜ |
| 7 | Smart capture: Android SMS, iOS Shortcuts link, statement import, receipts, voice | ⬜ |
| 8 | Ask Naseh (Gemini on the server, confirm-then-execute, undo) | ⬜ |
| 9 | Telegram bot | ⬜ |
| 10 | Family, tasks and appointments, daily review and streak, push notifications | ⬜ |
| 11 | Settings, export, dark mode, English, offline sync, paid plans checkout | ⬜ |
| 12 | Landing page (prerendered), legal pages, security review, iOS build on Codemagic | ⬜ |

## Phase 1 scope

Progress: server ✅ (49 API tests) · web ✅ (14 component tests, 15 Playwright runs at 390/768/1440) · CI ✅ · mobile 🔨 waiting on the Flutter SDK download. Owner test guide: [PHASE-1-TESTING.md](PHASE-1-TESTING.md).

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
