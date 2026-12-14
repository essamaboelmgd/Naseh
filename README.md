# Naseh · ناصح

Personal finance for Egyptian users: bank SMS capture, budgets, goals, debts and a plain-Arabic assistant. Arabic first (RTL).

| Package | What it is |
|---|---|
| [`server/`](server) | REST API on Node 24, Express 5, Prisma and PostgreSQL. Owns every business rule. |
| [`web/`](web) | Web app and admin console. React 19, Vite, Tailwind CSS 4, TanStack Query. |
| [`mobile/`](mobile) | Android and iOS app in Flutter. |
| [`shared/tokens/`](shared/tokens) | Design tokens that generate the CSS theme and the Dart theme. |
| [`shared/openapi.json`](shared/openapi.json) | API contract generated from the server's route definitions. |

## Requirements

- Node 24 (`.nvmrc`) and npm 11+.
- Nothing else. PostgreSQL runs from embedded binaries: no Docker, no system install.

## Run it locally

```sh
npm install

# 1. Database (keep this terminal open)
npm run db:start -w server

# 2. API: copy the env file, fill JWT_SECRET and OTP_PEPPER, then
cp server/.env.example server/.env
npm run dev -w server

# 3. Web
cp web/.env.example web/.env
npm run dev -w web       # http://localhost:5173
```

Make yourself an admin (the user is created if it does not exist yet):

```sh
npm run admin:grant -w server -- 01012345678
```

Until an SMS provider is connected, sign-in codes are printed in the API terminal. Setting `OTP_FIXED_CODE=123456` in `server/.env` makes every code `123456` in development.

## Checks

```sh
npm run lint
npm run typecheck
npm test                         # tokens, API on a real PostgreSQL, web components
npm run test:e2e -w web          # Playwright at 390, 768 and 1440 px
```

The API tests start their own throwaway PostgreSQL; nothing touches your local database.

After changing server routes, regenerate the contract and the typed web client:

```sh
npm run openapi -w server && npm run api:types -w web
```

CI (`.github/workflows/ci.yml`) runs all of the above and fails when generated files are stale.

## More

- [docs/ROADMAP.md](docs/ROADMAP.md): phases and what is in each.
- [docs/FEATURES_COMPARISON.md](docs/FEATURES_COMPARISON.md): every feature of the old Naseh and of MoneyLoop, the scope of the rebuild.
- `legacy/` (not in git): the previous Flutter + Firebase app, kept locally for reference.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the code is laid out and why.
