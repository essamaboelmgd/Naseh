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
