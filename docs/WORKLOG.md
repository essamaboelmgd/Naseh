# Naseh work log

## 2026-12-19 · Codex · First mobile release

- Bumped the mobile version to 0.1.2+2 for the signed Android release. The existing v0.1.1 tag points to version 0.1.0 and is preserved.
- The iOS workflow produces an unsigned inspection archive. Installing on an iPhone still requires Apple signing.
- Owner feedback is being reviewed from the local screenshots and recordings before product fixes are approved.
- Published [v0.1.2](https://github.com/essamaboelmgd/Naseh/releases/tag/v0.1.2) after successful Android and unsigned iOS builds. The release includes the signed APK and AAB and an unsigned iOS inspection archive. The old v0.1.1 tag remains unchanged.
- Reviewed 50 recordings with local Whisper and 32 screenshot previews. Added the proposed fixes to [FEEDBACK-REVIEW.md](FEEDBACK-REVIEW.md) for owner approval. The public API currently advertises 88 paths versus 119 in the repository.

## 2026-12-19 · Codex · Stale currency protection

- Added the `User.currencyRevision` migration and exposed `user.currencyRevision` in profile and session responses. It increments on each actual currency change, including a return to the original currency. Access tokens sign both currency and revision at issuance and refresh.
- Database-backed financial writes and currency changes require `Currency-Revision` from the form when it opened. The server compares the header and signed claims under the User lock in the same transaction as the mutation, before idempotency replay. Nested transaction scopes reuse the enclosing transaction. Currency changes take the stronger profile lock upfront.
- Stale claims or form revisions return 409 with `error.details.reason = STALE_CURRENCY`. Missing headers return 409 with `CURRENCY_REVISION_REQUIRED`. Clients must preserve the form revision across automatic refresh and review stale amounts before resubmitting. Reads and unrelated preferences remain available. External assistant requests and statement extraction stay outside the transaction.
- Updated currency-dependent test sessions and added regression tests for stale creates, updates, profile changes, keyed retries, sync, legacy tokens, automatic refresh, return to the original currency and concurrent profile changes. The test harness supplies the token revision for newly opened test forms unless overridden.
- Five focused suites reported 34 passing tests on embedded PostgreSQL with the native Vitest loader. The Windows process remained open during teardown and was interrupted after the passing summary.
- Server type checking and scoped ESLint passed after correcting the test polling loop. The OpenAPI document was regenerated for the revision field and header.
- No commit. Apply the database migration before deploying. Internal jobs and public links do not use access-token currency claims. The guard covers the mounted financial routes listed in `currency-writes.ts`, which must be updated for new financial domains.

## 2026-12-19 · Codex · Financial review net worth and profile

- Updated `server/src/modules/networth/` to separate EGP holdings and foreign assets and liabilities, and read accounts, debts and installments in one repeatable-read transaction. The API now returns `otherCurrencyLiabilities` grouped by currency.
- Updated `server/src/modules/holdings/` to report EGP explicitly, remove valuation clamping and reject values beyond the exact JSON integer range. Updated `server/src/modules/users/` to guard profile currency changes against existing currency-dependent records and concurrent inserts. Regenerated `shared/openapi.json` and `web/src/lib/api/generated/types.gen.ts`. No Prisma schema changes.
- Added `server/test/financial-review-networth.test.ts` for currency separation, concurrent reads and profile changes, guard coverage and valuation limits. Focused net-worth and profile tests passed with the native Vitest configuration loader after the default loader hit a Windows permission error. The test processes printed passing summaries but remained open during teardown and were interrupted. Server type checking and scoped lint passed.
- Popper quota integration should acquire the existing `User` lock first, before record locks and before quota or profile-currency reads. Profile currency changes take `FOR UPDATE` on that same row, and snapshot writes use the existing user lock. Stale clients can still submit implicit amounts after a currency change without a currency or version precondition. See `FINANCIAL-REVIEW.md` for limits. No commit.

## 2026-12-19 · Codex · Telegram debt and organizer commands

- Added /debt, /repay, /task and /appointment previews, explicit confirmation and durable replay protection in the server Telegram module. /debts now shows open debt IDs. Added a TelegramAction migration and transaction-aware organizer creation; debt recording and payments reuse the debt service.
- Confirmation checks the linked owner, expiry, account and current debt under locks. Undo is available for unchanged tasks and appointments for ten minutes. Financial changes must be reviewed and reversed in Naseh.
- Added focused Telegram integration tests for concurrent confirmations, stale and foreign debts, expiry, replay and task undo. Nine tests passed with embedded PostgreSQL using `--configLoader native`. The default config loader hit Windows EPERM. Server typecheck and scoped lint passed before the final task undo field checks. No commit or client changes by this agent. Independent financial review remains pending.

## 2026-12-19 · Codex · Phases 11–12 integration

- Connected account preferences to web and mobile themes and language. Added reviewed offline transaction drafts, with explicit confirmation and a stable retry identifier. Browser drafts are encrypted in IndexedDB and cleared on logout. The device and same-origin code can still access local data.
- Added public landing and information pages based on the Figma landing designs. The static web build prerenders public pages and uses lazy-loaded application routes. Legal text and contact details need owner approval before public launch.
- Added unsigned iOS CI artifacts for inspection. Installing on an iPhone still requires Apple signing. Updated deployment and owner-testing guides, including offline draft steps.
- Web lint and production build passed. Landing browser tests passed at 390, 768 and 1440 widths, and the real-browser encrypted storage check passed. The main JavaScript chunk remains about 561 kB before compression.
- Expanded Arabic/English captions and dark palettes on both clients. Some dynamic captions, dates and device-level dark-mode checks still need review. Mobile analysis found six informational issues which were corrected for the follow-up check.

## 2026-12-19 · Codex · CI follow-up

- The mobile release lint workaround passed CI. Updated two subscription tests to reflect the Free export flag introduced in phase 11, while retaining a restricted-feature check with receipt scanning. Both focused test files passed locally.

## 2026-12-19 · Codex · Phase 11 account data and sync

- Added server-backed language and theme preferences, transaction export in CSV and XLSX, and permanent account deletion. Exports follow the plan's export flag, enabled for Free by default. Exports contain up to 20,000 transactions and preserve amounts as exact decimal text.
- Account deletion requires a sign-in within ten minutes. Refreshing a token does not renew that window. Deletion removes the user's records and keeps audit entries with the actor removed.
- Added an idempotent endpoint for submitting reviewed offline transactions. A repeated identifier cannot create a duplicate or change the submitted data, and deleted transactions cannot be recreated by replay.
- Focused account, export, authentication and sync tests passed. Type checking and lint passed. Live payments remain disabled while the project is free.

## 2026-12-19 · Codex · Phase 10 integration

- Added device push registration and a separate PM2 delivery worker for browser Web Push and Firebase Messaging. Delivery uses generic text and tracks attempts per device. Provider credentials remain server-only. Browser and native permission prompts follow explicit user opt-in.
- Added appointment reservations and reminders. Reservations reduce the current period's safe-to-spend amount without moving account balances. Family spending shares and their percentages come from the server, and each member controls disclosure.
- Connected the Figma-based organizer, family, daily review and notification screens to web and mobile navigation. Added the home review streak, transaction deep links, and notification-tap navigation after unlocking.
- Added deployment configuration and [phase 10 owner tests](PHASE-10-TESTING.md). Live push delivery and iOS signing still require provider credentials and devices.

## 2026-12-19 · Codex · Phase 10 Flutter daily review and notifications

- Added the F1 daily review and F2 notifications screens under `mobile/lib/features/daily_review/` and `mobile/lib/features/notifications/`. Both use the shared RTL design components and the phase 10 API. The review opens transaction details and supports suggested expenses. Notifications support individual and bulk read actions.
- Added focused API and widget tests in `mobile/test/features/daily_review/` and two Figma-based goldens in `mobile/test/goldens/`. The review API supplies transaction type and title only, so the rows show type in place of the design's category and account details. The notification settings destination can be supplied through `onSettings`.
- Scoped Flutter analysis passed. All seven focused tests, including both goldens, passed. Router and shell wiring remain with the owner. No commit was made.

## 2026-12-19 · Codex · Telegram transaction follow-up

- Added income and same-currency transfer previews, server-calculated transfer fees, and a ten-minute undo for unchanged transactions without dependent records. The additional migration preserves the previously deployed migration.
- Six Telegram integration tests passed, including concurrent confirmation, cross-account access, transfer fees and undo after an edit. Server typecheck and lint passed.

## 2026-12-19 · Codex · Phase 9 Telegram

- Added private-chat linking with a one-time hashed code, a protected webhook, account-scoped summaries and an explicit expense preview/confirmation. Confirmation locks the user and consumes the draft once. Added opt-in morning summaries and a separate PM2 worker.
- Added server-only Telegram settings, an explicit webhook setup command, database migration and regenerated API bindings. No bot credentials were supplied. Live delivery remains unverified.
- Connected web and mobile linking screens. Compared mobile E7 with Figma and added its golden. The code is longer than the sample frame to provide sufficient randomness. The app opens only HTTPS t.me links through the native bridge.
- Added owner steps in `PHASE-9-TESTING.md` and the master guide. Commands for transfers, debt changes, tasks, appointments and general AI conversation remain open. No external credentials were committed.

## 2026-12-19 · Codex · Phase 8 Ask Naseh

- Added authenticated assistant endpoints, a Prisma migration, server-side Gemini configuration, consent, quota enforcement, optional history and atomic confirmation/undo for income and expense proposals. Provider tests use a mock. No live key was supplied.
- Connected web and Flutter screens to the API, including unavailable state and privacy controls. Compared W15/E1 with Figma, adjusted desktop layout and added a mobile golden. Suggested questions use the financial period aggregates available to the assistant.
- Server focused integration tests, TypeScript and lint passed. Web component tests and responsive Playwright at 390/768/1440 passed. Flutter analysis and five focused widget tests passed. Added owner steps in `PHASE-8-TESTING.md` and the master guide. Live Gemini and physical-device verification remain pending.

## 2026-12-19 · Codex · Session verification and Android build

- Token configuration tests passed, including 18 server tests and 3 web session tests. Both TypeScript checks passed. Fixed the web and mobile lint issues reported by CI in `7d1cf80`.
- Android release build succeeded with `-Dorg.gradle.project.kotlin.incremental=false` after the Windows Kotlin cache error. The local APK uses the emulator API address and debug signing for testing. A real phone needs a reachable API address. Production release signing remains configured separately.

## 2026-12-19 · Codex · Session configuration

- Access and refresh lifetimes now come from `server/.env` using `ACCESS_TOKEN_TTL_MINUTES` and `REFRESH_TOKEN_TTL_DAYS`. The refresh lifetime also controls the HTTP-only cookie and restarts on rotation. Defaults remain 15 minutes and 30 days.
- The web build accepts `VITE_REFRESH_EARLY_SECONDS` for refreshing before a request. Token lifetimes remain controlled by the server. No secret belongs in a Vite or Flutter environment file.
- Added token lifetime and web session tests. Phase 7 Android release build initially failed in Kotlin incremental caching on Windows; a retry with incremental compilation disabled is running.

## 2026-12-19 · Codex · Phase 7 integration and verification

- Reviewed the five mobile capture screens and web W16 against Figma. The screens use actual account and capture data. Native camera controls and speech levels remain platform-dependent.
- Connected explicit Android/iOS statement picking, global shared-text handling, capture shortcuts and the web route. PDF/XLSX extraction requires consent, then column mapping and separate transaction confirmation. The server applies per-user rate limits and bounded extraction.
- Verified the focused server capture tests, web capture tests and Flutter capture/bridge tests. Playwright capture passed at 390, 768 and 1440. The wealth and admin tests also passed at all three sizes after separating their test admin accounts. The previous GitHub run `50453495678` passed all four jobs.
- Added the owner’s sample data and steps to `PHASE-7-TESTING.md` and `MASTER-TESTING.md`. Native device testing, iOS compilation and Play’s restricted SMS permission approval remain pending. The local Android release build is in progress.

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
- The initial investment chart used execution prices. It has since been connected to the recorded market-price history endpoint. Owner acceptance remains pending.

## 2026-12-19 · Codex · Android release setup

- Added a tag-triggered Android release workflow that requires a signing key and HTTPS deployment variables. It creates a draft GitHub release with APK and AAB files. Local and regular CI builds retain development signing when no release key is supplied.
- Updated `docs/DEPLOY.md` with the required secrets, variables and tag procedure. No signing key or credentials were created or uploaded. The signed workflow needs the owner’s key and repository settings for an end-to-end run.

## 2026-12-19 · Codex · Phase 6 mobile and verification

- Committed the Figma-based net-worth, gold and investment screens, account selection and supporting mobile tests as `90c05e6`.
- Flutter analysis passed. The full local run found four date-dependent goldens. Injected fixed clocks in the affected tests and all 50 affected golden tests passed. A linked-sale widget test also passed after correcting its fixture.
- Web type checking and lint passed, with five focused tests passing. Browser testing found a narrow-screen overflow in price alerts. The shared detail layout was adjusted and the wealth flow is being checked again.

## 2026-12-19 · Codex · Phase 6 W13 price history

- Added authenticated `GET /v1/prices/history` in the server prices module for recorded stock, crypto and gold (24/POUND) quotes. The rolling range is 1–365 days (default 30), with up to 1000 newest quotes returned oldest first, and a truncation flag. Prices are integer piastres; missing history is empty.
- Updated `server/test/prices.test.ts`, generated `shared/openapi.json` and the generated web API client/types. All 28 prices integration tests passed on embedded PostgreSQL; server typecheck and focused lint passed. No handwritten web/mobile changes or commit. W13 client integration and owner acceptance remain pending.

## 2026-12-19 · Codex · Phase 7 mobile coordination

- Mobile work is confined to handwritten Flutter and mobile tests. Please share the staged capture API contract here or in the server module when ready, including consent and confirmation semantics. I will append mobile verification separately; please preserve this entry.

## 2026-12-19 · Codex · Phase 6 verification

- The web wealth flow passed Playwright at 390, 768 and 1440 pixels after fixing the narrow-screen alert layout. Flutter analysis and the affected golden tests passed. The owner still needs to accept phase 6.
- Added the admin market-price entry screen and validation. Prices can be entered for gold, stocks and crypto; the server remains responsible for deriving other gold grades and checking price alerts. The screen uses the existing admin visual language.
- The combined owner guide includes a worked purchase and sale example. The signed Android release workflow still needs the owner's signing key and deployment settings. No credentials were created.

## 2026-12-19 · Codex · Phase 7 server smart capture

- Added the capture module, Prisma migration and authenticated review API under /v1/capture. GET lists a paginated queue by status (PENDING by default); POST /import takes {items:[{source,type,amount,currency,occurredAt,title?,sender?,accountId?,externalId?}]}; POST /statement takes {csv,accountId,currency,columns:{date,amount,title?},positiveIsIncome?}. Both imports return {items,duplicateCount}; items contains newly staged rows. POST /:id/confirm takes the regular create-transaction fields (excluding excludeFromStats) and returns the confirmed candidate; POST /:id/dismiss returns the dismissed candidate.
- Candidate fields: id, source (SMS/STATEMENT/RECEIPT/VOICE), status (PENDING/CONFIRMED/DISMISSED), type (EXPENSE/INCOME), positive integer piastre amount, currency, occurredAt, nullable title, sender, accountId, transactionId, and createdAt. Confirm may review/correct data and defaults the transaction date to the staged date. Statement confirmation must retain its imported account. A retry returns the original confirmed candidate and transaction ID even if the transaction was subsequently deleted.
- Imports are atomic, deduplicated per user/source using a stable external ID when provided or normalized content otherwise. CSV uses account-scoped fingerprints and per-identical-row occurrence counts. Cross-source/manual duplicates require human review. Free-plan SMS sender quota counts distinct historical senders; statement import and receipt capture require their existing entitlements. Voice accepts structured candidates only.
- CSV accepts up to 100 data rows, 50 columns, 60,000 characters, a header, comma delimiters, quoted fields, ISO calendar dates and signed decimal amounts with at most two fractional digits. Positive values are income by default; mapping uses zero-based column indexes. Malformed files are rejected as a whole. Identical rows within a file are preserved; overlapping statement ranges without bank-issued IDs can remain ambiguous.
- Transaction creation is inside the same database transaction as confirmation, serialized per user, with normal account/category/transfer validation. Staging and dismissal do not affect balances. Transaction source remains MANUAL in the existing transaction contract, while the capture candidate retains its import source.
- Regenerated shared/openapi.json and generated web API bindings; no handwritten web/mobile edits. Focused capture, transaction and subscription integration suites passed on real embedded PostgreSQL (29 tests). Server typecheck and lint passed. No commit.
- Remaining: native SMS collection and parsing, iOS Shortcut integration, PDF/OCR, receipt image extraction, voice transcription, external integrations, client verification against E5/E6/W16 and owner acceptance. No external SMS/Gemini tokens used.
- Confirmation is restricted to income or expense fields. Added optional source filtering before pagination and verified four capture integration tests. Updated development dependency overrides and lockfile; `npm audit` reported zero known vulnerabilities after installation.
- Notification behavior discussed with the owner. Web Push is still planned for phase 10. Design it with explicit permission, a service worker, independent push subscriptions and generic lock-screen text. Session refresh currently rotates for 30 days from the last successful refresh. Revoke the device subscription on explicit logout and allow the owner to turn notifications off.

## 2026-12-19 · Codex · Phase 7 native capture bridge

- Implemented `mobile/lib/core/capture/native_capture_bridge.dart` and native Android/iOS channels. Coordinated the public methods and warm/cold shared-text handling with the mobile capture UI agent. Raw text is returned for editable review only. Shared input is in memory, bounded and consumed explicitly. No inbox or storage-wide permissions, persistence, transaction creation, or capture logging were added.
- Android uses the device speech activity with an explicit notice that the service may use the internet, an offline preference, the system image document picker and bundled ML Kit Latin OCR (16.0.1). ACTION_SEND accepts user-shared plain text. Android OCR does not support Arabic script; speech depends on the device's installed recognizer and locale support.
- iOS uses Speech with on-device recognition required, microphone/speech authorization, explicit recording consent, a 30-second limit and background cancellation. Vision OCR uses user-selected photos and Arabic where the installed OS exposes Arabic support. Shortcuts can URL Encode user-selected text and use Open URLs with `naseh://capture?text=<encoded text>`; the scene receives the text for review, including cold launch. No SMS reading permissions or automatic transaction recording.
- Five bridge contract tests passed and focused Flutter analysis passed. Native Android compilation is pending local SDK/Gradle verification; iOS compilation/device testing requires macOS and Xcode. No commits. Direct camera acquisition is not implemented; users select an existing receipt image in the OS picker. The app-level launch/warm review routing remains with the mobile UI/parent integration.
- Native APK build was attempted with the local Java and Flutter SDKs. Gradle 9.5.0 distribution download stalled at a zero-byte partial archive, and the Android SDK has no `platforms` directory. Android compilation/device verification therefore remains blocked. Both native XML manifests parsed and `git diff --check` passed.

## 2026-12-19 · Codex · Phase 7 receipt camera capture

- Receipt capture now presents an explicit bilingual Take photo / Choose image choice on Android and iOS, with a picker-only choice if the camera is unavailable. The Dart method still returns transient OCR text or cancellation for the existing review flow.
- Android delegates photography to the device camera activity without declaring camera or storage permissions. A full-size photo is written to a uniquely named private cache file exposed solely through a non-exported, receipt-directory FileProvider. The per-URI read/write grant is revoked after camera return; the file is deleted on successful OCR, cancellation, failure or activity destruction. The next activity launch removes orphan receipt files from a previous process. Added AndroidX Core as the explicit FileProvider dependency, the optional camera feature/query/provider and `res/xml/receipt_file_paths.xml`.
- iOS presents the system still camera only after explicit selection and video permission authorization. Added bilingual NSCameraUsageDescription. Existing PHPicker requires no library-wide permission. Both camera and picker send the resulting UIImage to the shared background Vision OCR function, with no app-created image file or photo-library save. Cancellation returns null; permission denial returns `permission_denied`.
- Eight focused Dart bridge tests pass and focused Flutter analysis passes. Native XML and permission/provider checks and Git diff checks pass. The original 24-megapixel OCR ceiling and Android Latin OCR limitation remain. Native device testing is pending. On a device, test the camera choice, first-use permission (iOS), denial/cancellation, retry via image picker, successful review text, and Android cache cleanup after all outcomes. No capture screen or `app.dart` changes and no commit.

## 2026-12-19 · Codex · Phase 7 mobile capture UI

- Added handwritten capture models, repository and screens in `mobile/lib/features/capture/`. Voice and receipt use the native bridge for transient text, with manual entry available. Shared SMS opens in the editor through `openSharedCapture`; the app-level handler owns draining the native queue after unlock. Settings and record shortcuts are wired separately by the parent.
- Staging requires explicit consent. Each candidate is reviewed with an account, category, amount and date before confirmation. Users can dismiss pending candidates. Source-filtered, paginated requests load review queues. Statement import accepts pasted CSV with explicit column mapping and consent, then reviews each new candidate individually.
- Compared E2–E6 with Figma and saved widget snapshots in `mobile/test/goldens/design_e2_voice.png`, `design_e3_receipt.png`, `design_e4_review.png`, `design_e5_sms.png` and `design_e6_statement.png`. These use test fixtures and do not show native system dialogs.
- The API accepts structured candidates only. Voice/OCR/shared text stays local and users enter the financial fields themselves. Receipt item grouping, live camera preview, waveform, automatic inbox reading, PDF/Excel extraction and bank-specific layouts remain unavailable. Android OCR supports Latin text; Arabic recognition depends on the platform. Native device verification remains pending as described in the bridge entry.
- Focused Flutter analysis passed. Three capture tests and five golden tests passed. To test, open a capture shortcut, enter or select text, consent to staging, review and confirm one candidate, and check that cancelling or dismissing does not create a transaction. Import a mapped CSV twice to check duplicate handling. Owner acceptance remains pending. No commit.

## 2026-12-19 · Codex · Explicit Android bank SMS scan

- Added `mobile/lib/features/capture/presentation/bank_sms_scan.dart` and an Android-only entry in the SMS screen. The user enters an exact sender, opts into the native scan, and selects a message. The native bridge returns at most 50 recent matches in memory. Cancellation, permission denial, unavailable devices and empty results have separate outcomes.
- The user explicitly consents before one message, sender and timestamp are sent to `POST /capture/sms/preview`. Recognized suggestions open the existing editor. Staging requires separate consent, retains the server's external ID, and still requires individual confirmation. Unrecognized or ambiguous messages can be entered manually. No automatic uploads or message logging were added.
- Google Play restricts SMS permissions. SMS-based money management is a potentially eligible use case subject to declaration and approval. Review the [Google Play SMS permission policy](https://support.google.com/googleplay/android-developer/answer/10208820) before distribution. The Android permission remains a release review risk. iOS continues to use user-shared Shortcuts.
- Focused Flutter analysis passed. Consent-flow tests cover scan cancellation, explicit preview, staging and preservation of the external ID. Native device testing and Play approval remain pending. No commit.
- Android SDK platforms and build tools became available. A Kotlin compilation attempt downloaded Gradle 9.5.0 all distribution and reached daemon startup, then was stopped at the owner's request while they prepare the verified bin distribution. No further native build was started.

## 2026-12-19 · Codex · Phase 7 Android bank SMS scan

- Added `BankSmsReader.kt`, manifest `READ_SMS`, and `NativeCaptureBridge.readBankMessages(sender)` with `BankSmsMessage(id, sender, body, receivedAt UTC)`. Shared contract with Bernoulli and coordinated the feature UI integration. The native method requires fresh explicit consent for each scan, requests READ_SMS only if needed, rejects blank or oversized/control-character senders, and refuses to start without an active focused activity. The app cancels the scan on activity stop/destruction and never attaches an SMS receiver or background task.
- Queries only the exact sender in `Telephony.Sms.Inbox` using bound selection arguments, newest first. Requests a provider row limit on Android 8+, reads at most 50 cursor rows even if a provider ignores its limit, and rechecks sender equality before returning body data. The cursor and transient cancellation state are cleaned up. Null means cancelled; empty list means no match; permission denial, invalid input, busy and unavailable are distinguishable. iOS continues to use Shortcuts/share or manual entry. No transaction creation, SMS persistence or logging in the bridge.
- Google Play restricts READ_SMS, with budget-management apps potentially eligible for an exception subject to declaration and approval. The OS installer may also deny the hard-restricted permission. Added release notes to `docs/DEPLOY.md`, including the official policy and Android permission references. If the exception is declined, the manifest permission must be removed for Play distribution and manual sharing remains available.
- Twelve focused Dart bridge tests passed and focused Flutter analysis passed. Native manifest/permission, exact-sender selection, maximum row count, absence of background receiver and Git diff checks passed. Device testing and native compilation remain pending; stopped Android build per owner instruction. No `app.dart` or capture UI edits by this agent, no commit.

## 2026-12-19 · Codex · Phase 7 capture screen fidelity

- Updated the E2 voice screen with an idle waveform, cancel/record/confirm controls and the staged review list. E5 now uses the requested Arabic heading and shows pending message cards with category chips and a reminder to review before recording.
- E4 displays the original OCR lines when available, with an option to expand them. E6 includes optional bank source chips and displays actual import counts and newly staged results. CSV column mapping remains explicit.
- Updated the five screenshots in mobile/test/goldens/design_e*.png using test fixtures. Added capture view tests alongside the Android SMS consent and preview tests.
- The waveform is static because the native bridge returns a transcript without audio levels. OCR supplies text without structured item grouping. Bank chips identify the selected source and do not provide bank-specific parsers. Native device testing and owner acceptance remain pending.
- Focused Flutter analysis passed. All 12 focused capture and golden tests passed. No commit.

## 2026-12-19 · Codex · Phase 7 capture polish and statement picker

- Refined E2 control order and green waveform, with a truthful text-ready chip and review rows. E4 keeps merchant, amount and date together and offers actual available categories for selection before opening the confirmation editor. E5 uses orange-bordered pending cards, category icons and a separate review action. E6 retains dark selected source chips and distinguishes file selection from CSV paste.
- Wired the native statement picker into the capture entry. CSV stays local for explicit column mapping. PDF and XLSX require separate consent for extraction at /capture/statement/extract. Extracted spreadsheet rows populate editable CSV, and PDF text is shown for manual CSV preparation. Staging requires a second consent and mapping step. No extraction automatically creates transactions.
- The picker and server extraction now accept up to 4 MiB. Scanned PDFs without text are unsupported. CSV remains subject to the 60,000-character server limit.
- E3 uses the OS camera/image picker. The dark screen is an entry screen with framing guidance; a live camera preview, system controls and the Figma sample receipt cannot be reproduced in the Flutter screen. The waveform is a static indicator because the bridge supplies no live audio levels.
- Regenerated and verified the five capture goldens. Focused Flutter analysis passed, and 11 capture tests plus five golden tests passed. Picker mocks cover CSV, oversized files and consent for PDF/XLSX extraction. Native device testing and owner acceptance remain pending. No commit.

## 2026-12-19 · Codex · Phase 7 statement file extraction

- Added authenticated POST /v1/capture/statement/extract with {format: 'PDF' | 'XLSX', base64: string}. The decoded file cap is 4 MiB (5,592,408 canonical base64 characters). A dedicated authenticated JSON parser applies to this endpoint; the global 100 KB limit and existing CSV staging behavior are preserved. Statement-import entitlement is required.
- XLSX returns {rows:string[][]}; PDF returns {text:string}. Raw extraction is transient and requires explicit client mapping/review before the separate CSV staging and transaction confirmation steps. No financial inference, candidate creation, balance changes or file storage occurs.
- Extraction runs in a separate Node process with an empty environment, a 96 MiB V8 old-generation heap setting, five-second deadline, maximum two concurrent workers, forced termination and awaited process closure. XLSX validates ZIP signature, entry counts, compressed archive metadata and actual decompressed size (4 MiB total), rejects XML DTDs and binary entries, and repacks validated entries before parsing. It supports a single sheet with up to 101 rows and 50 columns. PDF supports up to 20 text-bearing pages; pages without text are rejected. Extracted content is limited to 60,000 characters. These limits intentionally exclude larger/multisheet workbooks, scanned PDFs and unsupported/encrypted files. The process heap limit does not constitute a hard OS memory/capability sandbox.
- Regenerated shared/openapi.json and generated web API bindings. Added PDF/XLSX fixture coverage, invalid and oversized inputs, wrong signatures, >100 KB request acceptance, ZIP expansion limit, authentication, entitlement, zero staging/money movement, and concurrency capacity recovery. Eight capture integration tests passed with embedded PostgreSQL, server typecheck/build and focused ESLint passed, and npm production audit reported zero known vulnerabilities. No handwritten client edits or commit.

## 2026-12-19 · Codex · Phase 11 web localization

- Added `web/src/lib/i18n/` with Arabic-default translations, a React subscription to the saved `['me']` locale, direction, currency and date helpers. Localized core feature screens, controls, status labels and selected dynamic sentences across home, accounts, budgets, goals, plan, debts, investments, net worth, recurring payments, capture, family, tasks and notifications.
- Kept settings, transactions, admin, app routes and generated files outside this change. No commit was made. Added `localization.test.tsx` for saved-locale changes, Arabic fallback, user names, dates and due labels.
- Web typecheck passed. All 60 web test files (203 tests) passed with a temporary Vitest configuration without the Tailwind plugin after the standard configuration failed to load the native binary in this environment. A subsequent focused run passed 18 files and 48 tests. Scoped lint passed after correcting the dictionary and query-key typing.
- Integration remains with the app owner. Apply the hook's `dir` and `locale` through a declarative application wrapper, and translate navigation labels from `app/nav` with `t`. Shared UI defaults, shared date helpers and some compound feature captions still need localization. Landing and admin localization remain outside this work.

## 2026-12-19 · Codex · Phase 11 web localization follow-up

- Updated admin and transaction screens, form validation, date formatting, filter labels, budget and transfer captions. Kept account names, notes and other user content unchanged. Updated shared date helpers and dialog/date controls, and extended dark palette coverage for native controls and additional token colors.
- Web typecheck and scoped ESLint passed. Six focused localization and transaction-form tests passed using a temporary Vitest configuration without the Tailwind plugin. The standard configuration could not load the Windows Tailwind native dependency and encountered an EPERM resolving Vite. Temporary files were removed.
- Remaining gaps include date and compound-caption call sites in other features, some generated transaction and plan descriptions, and visual verification of dark mode across screen sizes. Arabic remains the default. No commit.

## 2026-12-19 · Codex · Phase 11 mobile presentation

- Reviewed the existing mobile localization and palette integration. Updated feature screens and shared feature widgets for static Arabic/English captions, field labels, and adaptive surfaces and text colors. Extended the mobile localization dictionary. Settings and record were left untouched.
- Kept the Figma light colors and intentional brand gradients and illustration colors. User-entered values remain rendered as supplied.
- Focused Dart analysis of mobile features completed with no errors or warnings and six informational hints. Two focused localization and presentation widget tests passed. No full suite or commit.
- Remaining gaps include interpolated captions and date formatting in several feature screens, some labels returned by context-free style helpers, and device-level dark-mode and English layout review. These need a follow-up visual pass.

## 2026-12-19 · Codex · F-07 online financial idempotency

- Added the financial request table and migration, transaction-aware service access, response replay and payload conflict checks. Wired transaction creation, refunds, trades, debt payments and settlements, contributions, recurring actions and splits.
- Web and Flutter retain user-scoped hashed fingerprints and retry keys across uncertain outcomes. Web uses tab session storage where available and Flutter uses secure storage. Logout clears the keys. Older clients may omit the header and remain unprotected.
- Regenerated the OpenAPI contract and web types. Focused database tests and web retry tests passed. Flutter formatting passed. Flutter tests and analysis could not run here because SDK cache access and workspace link resolution were denied.
- To verify, deploy the migration and repeat a keyed request with the same payload. Confirm the response is unchanged and the balance moves once. Change the payload with the same key and expect 409. No full suite, Docker or commit.

- Verification follow-up: six database tests passed, including trades, debt payments and splits. The test process remained open after reporting results and was stopped. Five focused web tests passed using a temporary configuration without the unavailable native Vite plugin. Web typecheck and scoped lint passed.
- The latest server typecheck reports a nullable JSON input type in `server/test/financial-review-recurring.test.ts:148`, owned by the recurring review work. Flutter execution remains blocked by SDK cache permissions.

## 2026-12-19 · Codex · Financial review F-03, F-04, F-08–F-11

- Updated recurring payments to lock the parent and create the ledger entry and occurrence in one transaction. Undo locks the payment and ledger entry, rejects refunds and changed schedules, and preserves the ledger on conflict. Currency changes are blocked after occurrence history exists.
- Updated plan position and display to retain period goal allocations after completion and credit recurring refunds against net obligations. Goal completion now synchronizes within the contribution transaction.
- Serialized account, budget and goal quota checks with creates and unarchives under a user lock. Account quota is unlimited in the default free plan, so its concurrency test temporarily sets a finite limit and restores it.
- Added focused financial-review tests and updated the plan timeline expectation. Server typecheck, scoped ESLint and Git diff checks passed. The focused recurring, plan and review tests reported 56 passing on embedded PostgreSQL using the native config loader. Windows teardown hung and the test process was interrupted after results.
- Keyed payment and undo retries use the shared financial-request infrastructure. Unkeyed retries can still advance to the next occurrence. No full suite, Docker or commit. Other review findings and quota resources remain with their respective owners.
## 2026-12-19 · Codex · Financial fixes integration

- Integrated separate foreign-currency liabilities in the web and Flutter net-worth views. Assets and liabilities without an exchange rate remain outside the main total.
- Server and web typechecks and web lint passed. Flutter analysis and 22 focused tests passed, including retry keys and foreign liabilities. Five focused web retry tests passed with the standard configuration.
- Regenerated the OpenAPI contract and web types. Added manual Telegram debt, repayment and task examples to the phase 9 guide.
- The final independent financial review is in progress. Full-suite and build verification will run in CI after the fixes are committed.

## 2026-12-19 · Codex · Financial review follow-up and integration

- Completed the independent follow-up and addressed stale currency forms using a monotonic user currency revision, signed claims and a write guard under the user lock. Web and mobile retain the form revision across token refreshes and never replay a rejected currency-sensitive action.
- Required retry keys for financial writes. Fixed cross-currency goal contributions, refund categorization, holding quota serialization and checked integer aggregates. Documented the findings and remaining limits in [FINANCIAL-REVIEW.md](FINANCIAL-REVIEW.md).
- Added the currency revision migration, regenerated the API contract and client types, and kept transport-provided headers optional in generated client types. Updated deployment and owner testing instructions.
- Server typecheck and lint passed, with 48 focused tests and 34 currency-guard tests passing. Web typecheck and lint passed. Focused Flutter tests passed. Final build and full-suite verification is delegated to CI.

## 2026-12-19 · Codex · CI follow-up

- CI exposed a cross-user goal contribution returning 500, a goal allocation test using current-period deposits while expecting prior-period savings, and an assistant test using a separate database scope. Corrected ownership handling and test setup, and added coverage for current-period deposits. The three focused server files passed 30 tests.
- Fixed web navigation after a revoked session. A tab that previously signed in returns to sign-in when its refresh is rejected. Anonymous visitors still see the landing page. The session tests and a focused admin browser test passed.
- The mobile and generated-file CI jobs passed, and the unsigned iOS build passed. The server and web fixes are queued for a fresh CI run.
- Follow-up CI [50502685691](https://github.com/essamaboelmgd/Naseh/actions/runs/50502685691) passed for server, web, mobile and generated files at `4054be4`. The iOS unsigned build passed at `6b8a8f2`, the latest change to mobile code.
