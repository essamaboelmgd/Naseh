# Architecture

## One API, two clients

The server is the only place business rules live: plan limits, trial eligibility, money math. The web app and the Flutter app render what the API returns and never re-derive it. Both clients talk to the same `/v1` API.

## Server

```
server/src/
  config/        env schema (Zod); the process refuses to start with bad config
  lib/           logger, Prisma client, errors, crypto, phone numbers
  lib/http/      endpoint() + mount(): one definition drives routing, validation, auth and OpenAPI
  middleware/    authentication guards
  modules/       one folder per feature: schemas, service, routes
  container.ts   wires services together (swappable in tests: SMS, Google)
  app.ts         Express app
```

- **Endpoints are declared once.** `endpoint({ method, path, access, body, query, response, handler })` gives request validation, response stripping, the auth guard and the OpenAPI entry. `shared/openapi.json` is generated from these, and the web client's types are generated from that file. A route cannot drift from its documentation.
- **Errors** have one shape: `{ error: { code, message, details? } }`. Clients switch on `code`.
- **Money** is integer piastres.
- **Auth**: phone OTP (hashed with a pepper, 5-minute TTL, 5 attempts, rate limited) or Google ID token. Access JWT for 15 minutes, opaque refresh tokens stored as hashes with rotation and reuse detection. The web app gets the refresh token as an httpOnly, SameSite=Strict cookie; mobile keeps it in the secure keystore.
- **Subscriptions**: plans and their limits are rows in the database, editable from the admin console. Expiry is evaluated on read, so no cron is needed. `assertWithinQuota` and `assertFeature` are what later features call.
- **Admin**: the role lives in the database and is granted by a CLI script, never by an email in code. Every admin action writes an audit row.

## Web

```
web/src/
  app/           router, providers, layout shells
  components/ui  design-system primitives built on the shared tokens
  components/layout
  features/      auth, home, subscription, settings, admin: pages + hooks per feature
  lib/api        generated client, session store, error mapping
```

Server state goes through TanStack Query only; there is no client copy of server data. The access token lives in memory, and a 401 triggers one silent refresh.

## Tests

- API: Vitest + Supertest against a real PostgreSQL started from embedded binaries per run.
- Web: Vitest + Testing Library for components; Playwright drives the built app against a real API and database at 390, 768 and 1440 px, and fails on horizontal overflow.
- Mobile: Flutter widget and golden tests.

## Structure references

- Feature folders on the web follow [bulletproof-react](https://github.com/alan2207/bulletproof-react).
- The Flutter app follows the feature-first Riverpod layering described by Code With Andrea.
