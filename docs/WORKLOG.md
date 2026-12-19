# Naseh work log

Shared handoff for Codex and Claude. Read this file and `ROADMAP.md` before working. Add a dated entry after each change, including the files, reason, tests, commit and remaining work. Record concurrent work here before editing the same files. Keep secrets and personal details out of this log.

## 2026-12-19 · Codex

- Reviewed the imported conversation, current Git state and Figma page inventory. Figma contains Foundations, Components, App Mobile, Web Desktop and Landing. Future screens must be compared with their frames. Screens without a frame follow the shared design system.
- Existing manual guides are `PHASE-1-TESTING.md` through `PHASE-5-TESTING.md`. A combined guide is being prepared in `MASTER-TESTING.md`.
- Phase 6 server code and deployment files are committed. Phase 6 web and mobile changes are present locally and still need review and verification. The roadmap status needs updating after verification.
- Financial work is underway on linking asset purchases and sales to accounts. Existing holdings currently do not move account balances. Review the API, tests and client wiring before marking the phase complete.
- The earlier money review is in `REVIEW-money-logic.md`. The final independent review is planned after all phases. The `wiqa` integration remains to be evaluated.
- Added optional account links to gold, stock and crypto purchases and sales. The server records balance movements atomically and excludes them from income and spending. Linked accounts and holdings have deletion safeguards. The API contract and migration changed. Server agent reported 84 passing integration tests and clean lint and type checking. Trade reversal and request idempotency remain open.
- Added account selection to mobile asset creation and trades. Flutter analysis passed after restoring dependencies. The phase 6 extra golden tests passed with updated images.
- Integrated `wiqa` request protection on the server. `WIQA_MODE` defaults to `monitor`; `block` enables enforcement and `off` skips loading it. This middleware does not inspect Prisma queries. Server type checking, lint and six focused tests passed. The production-only npm audit reported no vulnerabilities; the full audit reported three high-severity development dependency findings that still need dependency upgrades.

## 2026-12-19 · Codex · Phase 6 web review

- Compared the net-worth and investments screens with Figma W12 and W13. Updated `web/src/features/finance/AreaChart.tsx`, the net-worth and investments screens, and their tests. The PDF action opens the browser print dialog.
- Added optional account selection in `web/src/features/holdings/TradeAccountField.tsx`, `HoldingDialog.tsx` and `TradeDialog.tsx`. Only active EGP accounts are offered for EGP profiles. Existing finance mutations invalidate finance queries on success. Added form tests for linked and unlinked trades.
- Web typecheck and targeted lint passed. All 142 web tests passed. Checked both screens in an isolated browser preview with sample responses at 390, 768 and 1440 pixels, with no horizontal overflow. The full Playwright run could not start its temporary database and exited before tests ran.
- The investment chart uses recorded execution prices and the latest available quote. A market-price history endpoint would be needed for a true market history chart. No commit was made. Owner acceptance remains pending.

## 2026-12-19 · Codex · Android release setup

- Added a tag-triggered Android release workflow that requires a signing key and HTTPS deployment variables. It creates a draft GitHub release with APK and AAB files. Local and regular CI builds retain development signing when no release key is supplied.
- Updated `docs/DEPLOY.md` with the required secrets, variables and tag procedure. No signing key or credentials were created or uploaded. The signed workflow needs the owner’s key and repository settings for an end-to-end run.

## 2026-12-19 · Codex · Phase 6 W13 price history

- Added authenticated `GET /v1/prices/history` in the server prices module for recorded stock, crypto and gold (24/POUND) quotes. The rolling range is 1–365 days (default 30), with up to 1000 newest quotes returned oldest first, and a truncation flag. Prices are integer piastres; missing history is empty.
- Updated `server/test/prices.test.ts`, generated `shared/openapi.json` and the generated web API client/types. All 28 prices integration tests passed on embedded PostgreSQL; server typecheck and focused lint passed. No handwritten web/mobile changes or commit. W13 client integration and owner acceptance remain pending.
