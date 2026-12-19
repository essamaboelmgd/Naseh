# Naseh (ناصح)

Personal-finance app for Egyptian users. Arabic first (RTL), English second.

## Layout

| Path | What | Stack |
|---|---|---|
| `server/` | REST API, the only owner of business rules | Node 24, Express 5, TypeScript, Prisma, PostgreSQL |
| `web/` | Landing page, web app, admin console | React 19, Vite, TypeScript, Tailwind CSS 4, TanStack Query |
| `mobile/` | Android and iOS app | Flutter, Riverpod, go_router, Dio |
| `shared/tokens/` | Design tokens; generates CSS and Dart | Node script |
| `shared/openapi.json` | API contract, generated from the server | |
| `docs/` | Roadmap, architecture, feature scope, test guides | |
| `legacy/` | The previous app (Flutter + Firebase), reference only. Git-ignored, never edited | |

## Rules that are not negotiable

- No Docker anywhere. PostgreSQL runs natively; tests use `embedded-postgres`.
- Business rules (money math, plan limits, "safe to spend") live in the server only. Clients render what the API returns.
- Secrets never reach a client and never get committed. Every package keeps an up-to-date `.env.example`.
- Every phase ships with tests: API integration tests on a real database, web component tests plus Playwright at 390 / 768 / 1440, Flutter widget and golden tests.
- Money is stored as integer piastres (`BigInt`), never floats.
- Code reads like a senior team wrote it: feature folders, small modules, no commented-out code, no comments that restate the code, conventional commits.
- Each phase ends with a hand-off: what was built, how the owner tests it, and an explicit go-ahead before the next phase starts.

## Commands

```sh
npm install                 # root workspaces: server, web, shared/tokens
npm run tokens              # regenerate CSS + Dart tokens from shared/tokens/tokens.json
npm run db:start -w server  # local PostgreSQL without Docker (embedded binaries)
npm run dev -w server       # API on :4000
npm run dev -w web          # web on :5173
npm test                    # server + web tests
cd mobile && flutter test   # Flutter tests
```

## Where things stand

See `docs/ROADMAP.md`. Design lives in Figma file `DmhNpguH4CWB7jr7Uo1Ak6` (pages: Foundations, Components, App · Mobile, Web · Desktop, Landing).

Read `docs/WORKLOG.md` before editing and record changes and verification there. Owner testing starts at `docs/MASTER-TESTING.md` when available.
