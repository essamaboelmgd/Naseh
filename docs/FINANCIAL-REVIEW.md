# Financial review follow-up

The independent review found 17 source-level issues. Focused existing tests passed (60), but the individual reproductions below were not run against the database. Keep financial sign-off pending until each fix has regression coverage. Severity reflects the review.

| ID | Severity | Issue | Status |
|---|---|---|---|
| F-01 | High | Net worth mixes EGP asset valuations with other currencies | Fixed |
| F-02 | High | Profile currency changes reinterpret existing monetary records | Fixed with revision checks, see notes |
| F-03 | High | Recurring payment and ledger creation are not atomic | Fixed, focused regression coverage |
| F-04 | High | Completing a goal releases its saved amount back to safe-to-spend | Fixed, focused regression coverage |
| F-05 | High | Editing an expense account after a refund separates the refund | Fixed |
| F-06 | High | Net worth reads can mix cash and liability snapshots | Fixed |
| F-07 | High | Retried online financial writes can duplicate movements | Fixed; key required |
| F-08 | Medium | Refunded recurring bills do not restore the spending pool | Fixed, focused regression coverage |
| F-09 | Medium | Concurrent creates or unarchives can exceed plan quotas | Fixed for accounts, budgets and goals |
| F-10 | Medium | Recurring undo can race with another payment | Fixed, focused regression coverage |
| F-11 | Medium | Recurring currency edits reinterpret settled occurrences | Fixed, focused regression coverage |
| F-12 | Medium | Foreign-currency debts are omitted from net worth | Fixed |
| F-13 | Medium | Holding values silently clamp at the monetary input ceiling | Fixed |
| F-14 | Medium | Concurrent transaction edits can overwrite unrelated fields | Fixed |
| F-15 | Low | Large integer aggregates can lose precision when converted to Number | Fixed |
| F-16 | Low | Web money parsing multiplies floating-point values | Fixed |
| F-17 | Low | Expense edits and refunds can bypass future-date validation | Fixed |

Record fixes, tests and any remaining limitations here as work progresses.

Recurring and plan follow-up uses a locked parent and one database transaction for payment, settlement and undo. Undo refuses payments with refunds or a changed schedule. Currency changes are rejected once a recurring payment has history. Period goal allocations retain deposits on completion, and recurring refunds reduce the period's net obligations. Account, budget and goal quota checks serialize with their writes under the user lock.

Focused regression, recurring and plan tests reported 56 passing tests on embedded PostgreSQL. The Windows test process did not exit after reporting results and was interrupted during teardown. Financial write endpoints now require a retry key. Account, budget, goal and holding quotas use a user lock. Other quotas have separate enforcement.

## Net worth and profile follow-up

- Holdings and market quotes are denominated in EGP. Net worth includes them in the main total only for EGP profiles. `otherCurrencies` reports foreign assets, including positive accounts, holdings and receivables. `otherCurrencyLiabilities` groups foreign debts, negative accounts and remaining installments by currency with their item details. No exchange rate conversion is performed.
- Account balances, holdings, debts and installment counts are read in one repeatable-read transaction. Market quotes are loaded separately for the requested valuation time.
- Currency changes are blocked when budgets, goals, splits, plan settings, holdings or net-worth snapshots exist. Accounts, debts and recurring payments retain their stored currencies. A profile change takes a PostgreSQL `FOR UPDATE` lock on the user, which also conflicts with foreign-key inserts. Snapshot writes use the shared user lock and check the currency before saving. Existing plan settings are guarded even without expected income.
- Currency-sensitive writes check the signed profile currency and the form's currency revision under the same user lock used for profile changes. The revision also detects changes back to the original currency. A stale session receives a conflict before the write. Clients refresh without replaying the rejected action and ask the user to reopen the app or reload.
- Computed holding values can exceed the input ceiling. Values outside the exact JSON integer range produce `VALUE_OUT_OF_RANGE` and holding writes roll back when detected. Existing historical snapshots have no currency column and cannot be automatically repaired if previously mixed.
- Focused regression coverage is in `server/test/financial-review-networth.test.ts` alongside the existing net-worth and profile tests.

## F-07 online financial writes

- Transaction creation and refunds, holding buys and sells, debt payments and settlements, goal contributions, recurring actions and split creation and settlement require `Idempotency-Key`. A successful response and all database changes commit together. Concurrent requests with the same user and key replay the stored response. A different path or body returns 409. Failed writes roll back the key and changes.
- Requests without a valid key are rejected. Successful records are retained until account deletion. Older clients need updating before using these endpoints.
- Web stores user-scoped hashed request fingerprints and keys in session storage when Web Crypto and storage are available. They survive a reload in the same tab. Closing the tab, unavailable storage or an insecure context without Web Crypto can lose the key. Flutter stores user-scoped hashes and keys in secure storage. Both clients retain keys on network errors and 5xx responses and clear them on logout. Repeating an identical action after an uncertain result replays the original request until its outcome is known.
- Focused integration tests cover concurrent duplicates, mismatched bodies and paths, rollback after a nested write, user isolation and replay. Web tests cover network and 5xx failures, reload and authentication replay. Flutter retry-key tests passed locally.

## Transaction edits and client amounts

- Expense edits lock and reload the transaction before validation. An expense with a refund cannot change accounts, and category changes propagate to its refunds.
- Edits and refunds reject future dates. Conversion to JavaScript numbers rejects unsafe integer values. Web amount parsing uses integer arithmetic.
- Goal contributions reject accounts in a different currency. Bulk category changes update linked refunds with the original expense and reject direct refund categorization. Planning aggregates use checked integer sums. Holding quota changes also take the user lock.
- The independent follow-up reviewed the fixes and ran 38 focused tests. Its additional findings led to the currency revision, goal currency and refund category fixes above. Focused regression tests cover these changes. Full integration and build checks run in CI.
- Older clients must be updated after the currency revision migration. Historical snapshots without currency metadata cannot be repaired automatically.
