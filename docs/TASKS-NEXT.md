# Next batch — tasks (2026-12-22)

Owner's rule: finish everything, fix every finding in one batch, then commit, deploy and release once (0.1.8).
Split: **[C]** = Claude, **[X]** = Codex. Codex doesn't commit; the coordinator reviews and runs the full suites.

## 1. Finish what's open (tests and lint)

- [X] 1.1 Update the 7 server tests that still expect the old free-plan limits, to the new policy: all free except AI.
  - Tests: capture quotas/entitlement, statement extraction entitlement, concurrent budget/goal quotas, the 90-day history (money-transactions and transactions listing), sms-sync sender limit.
  - Keep the quota code paths, and assert that free users are no longer limited.
- [X] 1.2 ESLint server:
  - `provider-chain.test.ts`: require-await, no-base-to-string.
  - `media-provider.ts`: unbound-method lines 43, 44, 57.
  - Delete the stray `server/vitest.unit.tmp.config.ts`.
- [X] 1.3 Web ESLint: 2 errors in `web/src/features/family/FamilyPanels.tsx`.

## 2. Mobile — owner's requests and device findings

- [x] 2.1 (done; tests and goldens pass, new test in `home_flow_test`) Home chart: tapping a point shows a popup/tooltip on the chart, anchored at the point and clamped inside the chart.
  - Shows the date plus that day's income, spending and net.
  - Must not push the section down; remove the text block under the chart.
  - Same for every tab: overview, spending, income, net worth, payments.
  - Update tests and goldens.
- [X] 2.2 Ask Naseh:
  - Show the user's own message as a chat bubble right away.
  - For a free user, show the Premium upsell from the server's PLAN_LIMIT_REACHED, not "unavailable".
  - Server: the plan check must run before the provider-availability check.
- [X] 2.3 Health bar: the first segment is barely visible on the dark card.
- [C] 2.4 Device walk on the new build is not finished (the phone disconnected).
  - Still to check: voice end-to-end with Groq, receipt with Gemini, SMS 30-day read and the sender picker, settings rows, subscription page, export, sign out and in.
  - Restart the journey API with the AI keys so AI is really exercised.
- [C] 2.5 Restart the journey API on the new code, then confirm the streak counts today after the first transaction.

## 3. Web — audit (see `docs/WEB-AUDIT.md` when the audit agent finishes)

- [X] 3.0 Owner (2026-12-22): "the landing page looks very bad and not like Figma", so check the whole site's UI and UX in light and dark mode and fix everything.
  - References: `docs/design-ref/landing-*.png`, `docs/design-ref/web/W01–W22`.
  - Codex brief: batch 2.
- [C+X] 3.1 Layout and visual polish at 390 / 768 / 1440, light and dark.
- [C+X] 3.2 Bugs and logic found in the audit.
- [X] 3.3 Parity with mobile:
  - Western digits in dates; consistent signed amounts.
  - The all-free-except-AI plan copy; the Premium page lists only AI features.
  - SMS auto-record state.
  - Server receipt/voice reading.
  - Waitlist.
  - A chart tooltip popup.
  - A tour or onboarding equivalent.
- [X] 3.4 Copy fixes (Egyptian Arabic and English).

## 4. Waitlist (built; to verify)

- [C] 4.1 Verify on the local API with WAITLIST_MODE on and off:
  - web landing, /signin, the admin list and CSV;
  - mobile sign-in for a new number vs an existing one.
- [C] 4.2 Migration order: `20261222000600_free_non_ai_limits` then `20261222000600_waitlist`; both apply cleanly on a fresh database.

## 5. Release (only after 1–4 are green)

- [C] 5.1 Full suites:
  - server: `tsc`, `eslint`, `vitest`;
  - web: `tsc`, `eslint`, `vitest`, Playwright 390/768/1440;
  - mobile: `analyze`, format check, `flutter test`.
- [C] 5.2 Conventional commits by area, then push.
- [C] 5.3 Production:
  - back up the database, pull, `npm ci`, build;
  - `npm run db:deploy -w @naseh/server` (3 new migrations);
  - production `.env`: `GROQ_API_KEY`, AI order vars, `WAITLIST_MODE` (owner decides on or off);
  - restart only `naseh-api`, `naseh-web-push`, `naseh-telegram-daily`; web staging build and swap.
- [C] 5.4 Bump to 0.1.8 and tag; CI publishes the release; `adb install -r` the signed APK on the owner's phone.
- [C] 5.5 Update `docs/MASTER-TESTING.md`, `docs/FULL-JOURNEY.md` and the WORKLOG.
