# Review: money and date logic (server)

This is the original review record. Subsequent commits `24b27b8`, `bc96d94`, `002eb54`, `205c40a`, `8aaabba`, `0f51f1b` and `58b8ccb` address the reported issues. See `WORKLOG.md` for current verification and remaining limitations. The independent final review is still pending.

Scope: `server/src/modules` (accounts, transactions, dashboard, budgets, recurring, debts, people, splits, goals, plan, health, safe-to-spend) plus `server/src/lib/period.ts`, `lib/money.ts` and `prisma/schema.prisma`. Read-only review. The pure unit tests (`period`, `shares`, `progress`, `safe-to-spend`, `scoring`) were run and pass (51/51). The Cairo calendar helpers were also exercised at the 2026 DST changes and at month ends (results under "Checked and correct").

Severity scale: **CRITICAL** = a stored or displayed money figure is wrong in normal use. **HIGH** = wrong money in a realistic edge case, or a figure the user acts on is wrong. **MEDIUM** = wrong in a less common setup, or a plan-limit or integrity gap. **LOW** = a narrow edge case or a hardening item.

---

## Findings

### M-01 · CRITICAL · Split paid from an account moves only part of the bill
`server/src/modules/splits/splits.service.ts:349-351` (with `personFor` at :233-245)

**What is wrong.** When the user paid the bill (`paidByMe: true`) from an account, the account is charged only for:
- the user's own share (an EXPENSE), and
- the shares of participants who got a debt (DEBT_OUT).

A participant who has no `personId` while `createPeople` is `false` (the default) gets `if (!personId) continue;`. Their share never leaves the account, but in reality the user paid the whole bill. `test/splits.test.ts:290-308` asserts this behaviour, so the test locks in the bug.

**Example.** The cash balance is 10,000.00 EGP. The bill is 900.00 EGP, split equally three ways: me, منى (a known person) and غريب (no person). The user paid it in cash.
- Today: cash = 10,000 − 300 (expense) − 300 (lent to منى) = **9,400**.
- Real cash: **9,100**. The account is 300.00 EGP too high.
- Spending for the period is also 300 too low, so budgets, safe-to-spend and health are all off by the same amount.

**Fix.** When `paidByMe && accountId`, every share that does not become a debt must still leave the account. Add those shares to the user's own expense:
```ts
let untracked = 0n;
// in the participant loop, for a non-me participant with no personId:
//   untracked += share; continue;
// after the loop:
const ownAmount = myShare + untracked;
if (ownAmount > 0n) transactionId = await ownExpense(tx, userId, input, ownAmount);
```
This means creating the own expense after the loop instead of inside it. The alternative is to reject `accountId` when any participant would get no debt (`createPeople` false and no `personId`). Update the test so it expects `1_000_000 - 90_000`.

---

### M-02 · HIGH · A refund of an expense excluded from stats still lowers spending
`server/src/modules/transactions/transactions.service.ts:451-462` (refund creation), read at `transactions.service.ts:161,192`, `dashboard/dashboard.service.ts:84`, `plan/position.ts:102`

**What is wrong.** `refund()` creates the REFUND row with the default `excludeFromStats = false`, and it does so even when the original expense has `excludeFromStats = true`. The transaction totals, day totals, dashboard, plan position, safe-to-spend and health all filter on the refund row's own flag, so they subtract a refund for spending they never counted. Turning `excludeFromStats` on for an expense later does not update refunds that already exist. Budgets are the only reader that handles this, through `refundOf: { excludeFromStats: false }` at `budgets.service.ts:99`.

**Example.** A user records a 20,000.00 EGP laptop with "exclude from stats" and later returns it for a full refund. Other spending this period is 6,000.00.
- Dashboard spending: 6,000 − 20,000 = **−14,000** (should be 6,000).
- Safe-to-spend: `discretionaryBeforeToday` falls by 20,000, so the daily allowance jumps.
- Health: the savings rate is clamped to 100%.

**Fix.** At creation, copy the flag: `excludeFromStats: original.excludeFromStats`. In `update()`, when `excludeFromStats` changes on an EXPENSE, also run `db.transaction.updateMany({ where: { refundOfId: id }, data: { excludeFromStats } })` (in the same `$transaction`). As an alternative, every stats query can match refunds with `OR: [{ type: { not: 'REFUND' } }, { refundOf: { excludeFromStats: false } }]`, as budgets already do.

---

### M-03 · HIGH · Safe-to-spend groups obligations by due date and spending by payment date
`server/src/modules/recurring/recurring.service.ts:217-276` (settled occurrences filtered by `dueDate` at :221), `plan/position.ts:151-180` (`paidKinds` only covers this period's obligations), `recurring.service.ts:384-401` (`settle` always settles `nextDueDate`, even when it is in a later period)

**What is wrong.** A paid occurrence counts as an obligation in the period that contains its **due date**. Its transaction is left out of discretionary spending only when that occurrence is in the **same** period's obligation list. When a bill is paid in a different period from its due date, the money is counted twice or moved to the wrong day.

**Example A: paying early counts the money twice.** The salary day is 1 and rent of 5,000.00 EGP is due 2027-01-01. The user pays on 2026-12-28.
- December: the rent transaction is not linked to any December obligation, so it counts as **discretionary**. December's remaining pool drops by 5,000.
- January: the occurrence (due 2027-01-01, PAID, 5,000) is in January's `obligations.total`, so January's pool also drops by 5,000.
- The same 5,000 is subtracted twice.

**Example B: paying late takes the whole amount out of today's allowance.** The internet bill (300.00) was due 2026-11-25, in the previous period, and is paid on 2026-12-10 with 20 days left. The allowance was 500/day.
- Before paying, the bill is an OVERDUE obligation.
- After paying, the occurrence leaves the December list because its due date is in November. The 300 becomes discretionary spending *today*.
- `availableToday` = 500 + 300/20 − 300 = **215**, where paying a bill that falls due inside the period leaves it at 500.
- The code comment at `recurring.service.ts:212-216` ("an overdue one counts once, in the period it is paid") is not what the code does.

**Fix.** Build both sides from the payment, not from the due date:
1. In `obligations()`, select settled occurrences where `transaction.occurredAt` is in the period when `transactionId` is set, and where `dueDate` is in the period otherwise (PAID_OUTSIDE):
   ```ts
   where: { status: { in: COUNTED }, recurring: { userId, currency },
     OR: [ { transactionId: { not: null }, transaction: { occurredAt: { gte: period.start, lt: period.end } } },
           { transactionId: null, dueDate: { gte: period.start, lt: period.end } } ] }
   ```
2. In `position.ts`, build `paidKinds` from every occurrence whose `transactionId` is among this period's transactions (query `recurringOccurrence.findMany({ where: { transactionId: { in: currentIds } } })`), not only from the period's obligation list.

---

### M-04 · HIGH · Refunds, debt payments and goal withdrawals can overshoot when requests race
`transactions/transactions.service.ts:436-465`, `debts/debts.service.ts:184-223` (runs in `$transaction` at default READ COMMITTED), `goals/goals.service.ts:300-322`

**What is wrong.** All three follow the same pattern: read what is left, check the amount, then insert. Nothing locks the parent row or keeps the check and the insert atomic. A double tap on mobile, or a retry, can create two rows that each passed the check.

**Examples.**
- A 1,000.00 expense gets two concurrent `POST /transactions/:id/refund {}` calls. Both read `remaining = 1,000` and both insert a 1,000 refund. The account rises by **2,000** and spending falls by 2,000.
- A 500 BORROWED debt gets two concurrent `pay {}` calls. Both pay 500: the account drops by 1,000, `paid = 1,000`, and `remaining` is clamped to 0, which hides the overpayment.
- A goal with 300 saved gets two withdrawals of 300. The result is saved = −300, which is displayed as 0.

**Fix.** Lock the parent row inside one `$transaction`, re-read, then insert:
```ts
await db.$transaction(async (tx) => {
  await tx.$executeRaw`SELECT 1 FROM "Transaction" WHERE id = ${id}::uuid FOR UPDATE`;
  const refundedSoFar = await tx.transaction.aggregate({ where: { refundOfId: id }, _sum: { amount: true } });
  // check, then create
});
```
For debts, lock `"Debt"` the same way inside `payIn`. For goals, lock `"Goal"`. Using `isolationLevel: 'Serializable'` and retrying on P2034 also works.

---

### M-05 · HIGH · Deleting an account puts the money back in the other account
`prisma/schema.prisma:285` (`toAccount ... onDelete: Cascade`), `accounts/accounts.service.ts:212-214`

**What is wrong.** Deleting an account cascades to transfers where it is the **destination**. Those transfer rows also debited the source account, so deleting them silently refunds the source. Deleting an account also removes the DEBT_OUT/DEBT_IN rows of debts that stay open. `test/accounts.test.ts:151-154` asserts this, so the test locks it in.

**Example.**
- Bank = 10,000. The user transfers 4,000 (+ 5 fee) to Wallet, so Bank = 5,995.
- Later the user spends the 4,000 from Wallet and deletes the Wallet account.
- Bank shows **10,000** again, although the 4,005 left it months ago. The fee also leaves the spending history.

**Fix.** Do not cascade incoming transfers:
- Option 1: refuse `DELETE /accounts/:id` while other accounts have transfers to or from it (return 409 and suggest archiving).
- Option 2: in `remove()`, before deleting, turn each transfer that touches the account into a plain EXPENSE or INCOME on the surviving account. For an incoming transfer that means an EXPENSE of `amount + fee` on the source, with `excludeFromStats: true`. Then change the relation to `onDelete: Restrict`.

---

### M-06 · MEDIUM · Several modules assume EGP and ignore the user's chosen currency
`budgets/budgets.service.ts:22,96`, `recurring/recurring.service.ts:36,163,176`, `debts/ledger.ts:3` and `debts/debts.service.ts:250-263,297`, `splits/splits.service.ts:213`, `health/health.service.ts:235` (borrowed in EGP compared with income in `user.currency`)

**What is wrong.** Users can pick `USD | SAR | AED | KWD | EUR` (`users.schemas.ts:43`). The dashboard, transactions and plan follow `user.currency`, but budgets, the recurring summary, debt totals and splits are hard-wired to EGP.

**Example.** A user with currency USD and only USD accounts spends $300 in "Groceries". The budget "Groceries $400" shows `spent: 0, status: ON_TRACK`, while the dashboard shows $300. The debts summary shows 0 borrowed even when the user owes $1,000. Health then reads `borrowed: 0` and scores DEBT_LOAD at 100. If the user owes 50,000 EGP, health divides that by USD income, which gives nonsense months.

**Fix.** Read the user's currency in each service and use it in place of the constants: `BUDGET_CURRENCY`, `DEFAULT_CURRENCY` in recurring `list()`, `MAIN_CURRENCY` in `debts.summary/groups` and `presentBalance`, and the split account check. In `health.forPosition`, pass `current.currency` to the debt summary. Alternatively, restrict `currency` to EGP in the profile schema until multi-currency is supported.

---

### M-07 · MEDIUM · Unarchiving an account skips the plan's account limit
`accounts/accounts.service.ts:178-198`

**What is wrong.** `create()` checks the quota (`assertWithinQuota(..., 'accounts', active)`), but `update({ archived: false })` does not. Budgets (`budgets.service.ts:271-274`) and goals (`goals.service.ts` update) do run this check.

**Example.** The FREE plan allows N accounts. The user archives one, creates a new one (N active again), then sends `PATCH /accounts/:old {archived:false}`. They now have N+1 active accounts, and can repeat this without limit.

**Fix.** Do the same as budgets:
```ts
if (archived === false && current.archivedAt) {
  await subscriptions.assertWithinQuota(userId, 'accounts',
    await db.account.count({ where: { userId, archivedAt: null } }));
}
```

---

### M-08 · MEDIUM · The user's share of a bill someone else paid is never counted as spending
`splits/splits.service.ts:331-346`

**What is wrong.** With `paidByMe: false, paidByPersonId`, the user's share becomes a BORROWED debt with no account. Repaying it later is a DEBT_OUT, which is correctly left out of stats. So the user's consumption never shows up as spending anywhere: not in budgets, the dashboard, safe-to-spend or health. The same happens when `paidByMe: true` without `accountId`.

**Example.** A friend pays a 900 EGP dinner and the user's share is 300. The user repays 300 from cash a week later. Cash drops by 300, but "Restaurants" spending for the month stays **0**, and the 300 restaurant budget shows 0% used.

**Fix.** When the user's share is recorded as BORROWED, also create an EXPENSE of that share. Book it on a non-moving basis: put the expense on the account used for the repayment, and make the repayment a TRANSFER-like movement rather than a DEBT_OUT. As an alternative, add an optional `accountId` for the user's own share and record the expense and the BORROWED debt there (net zero on the account until repaid). At minimum, document that "paid by someone else" splits do not count as spending.

---

### M-09 · LOW · Plan reserves the full monthly contribution of a nearly finished goal
`plan/position.ts:212-214`

**What is wrong.** `goalsPlanned` adds up `monthlyContribution` for every goal that is not DONE, even when less than that is left to save.

**Example.** The target is 10,000, 9,500 is saved and the monthly contribution is 2,000. Safe-to-spend sets aside **2,000** when only 500 is needed, so the pool is 1,500 too small.

**Fix.** `sum(goals.filter(g => g.status !== 'DONE').map(g => Math.min(g.monthlyContribution, g.remainingAmount)))`.

---

### M-10 · LOW · Searching for a very large number causes a 500 error
`transactions/transactions.service.ts:95-101`

**What is wrong.** `searchedAmount` accepts any finite number and converts `value * 100` to BigInt. For values above about 9.2e16, Postgres `bigint` overflows and the list endpoint returns 500.

**Example.** `GET /v1/transactions?q=99999999999999999999` gives a BigInt of 1e22, Postgres reports "value out of range for type bigint", and the response is 500.

**Fix.** `return Number.isFinite(value) && value > 0 && value * 100 <= MAX_AMOUNT ? BigInt(Math.round(value * 100)) : null;`

---

### M-11 · LOW · Split totals can exceed `MAX_AMOUNT` and 2^53
`splits/splits.service.ts:203-249`, `splits/splits.service.ts:338,355` (`toNumber(share)`)

**What is wrong.**
- Each item is capped (`price ≤ 1e12`, `quantity ≤ 100`, up to 100 items), but the subtotal and total are not, which breaks the "anything larger is a typo" invariant.
- Shares are converted to `number` before `debts.recordIn`, so totals above 2^53 lose precision.

**Example.** One item at `price = 1e12` with `quantity = 100` gives a subtotal of 1e14, which is 100 × `MAX_AMOUNT`. One hundred such items give 1e16 > 2^53, and the debt amounts get rounded.

**Fix.** After `plan()`, check `if (split.total > BigInt(MAX_AMOUNT)) invalid('subtotal', 'TOO_LARGE', ...)`.

---

### M-12 · LOW · Editing or deleting a linked transaction leaves its recurring occurrence or split out of step
`transactions/transactions.service.ts:368-434`

**What is wrong.** A transaction created by `recurring.pay` or by a split can be edited (amount or account) or deleted through `/transactions` like any other.
- Recurring: `RecurringOccurrence.amount` keeps the old value. After a delete, the occurrence stays PAID with `transactionId = null`.
- Splits: `SplitBill.transactionId` is a plain column with no foreign key, so it points to a row that no longer exists.

**Example.** A rent payment of 5,000 is recorded, and the user then corrects the transaction to 5,500. Plan `obligations.paid` still says 5,000. If the user deletes the transaction instead, the bill shows as paid although no money left the account.

**Fix.** In `update()` and `remove()`, look up `recurringOccurrence.findFirst({ where: { transactionId: id } })`. On update, sync `amount`. On delete, either refuse (409, "undo the payment instead") or delete the occurrence and restore `nextDueDate`, using the same logic as `undo`. Apply the same rule to `SplitBill.transactionId`, or give it a real relation with `onDelete: SetNull`.

---

### M-13 · LOW · A goal is "behind" on its own deadline day
`goals/progress.ts:27-30,61`

**What is wrong.** The deadline is stored as Cairo midnight at the *start* of the day, and `monthsUntil` returns 0 when `days <= 0`. On the deadline day itself, the goal is therefore flagged overdue (`BEHIND`) and `monthlyNeeded` is the whole remaining amount.

**Example.** The deadline is 2026-12-16. Today, 2026-12-16 at 10:00, the goal shows `monthsLeft 0` and `BEHIND`.

**Fix.** Treat the deadline day as included: `days < 0 ? 0 : Math.max(1, Math.ceil((days + 1) / AVERAGE_MONTH_DAYS))`, and `overdue = daysBetween(startOfToday(now), deadline) < 0`.

---

### M-14 · LOW · Filtering the transaction list by account counts the fees of incoming transfers
`transactions/transactions.service.ts:127-129,164-167`

**What is wrong.** With `accountId=X`, transfers *into* X match, and `totalsFor` and `dayTotalsFor` add their `fee` to X's spending, although the fee was charged to the source account.

**Example.** Filtering by Wallet, an incoming InstaPay transfer of 1,000 from Bank with a 1.00 fee shows Wallet spending of 1.00.

**Fix.** When `query.accountId` is set, count `fee` only for rows where `accountId === query.accountId`. In `totalsFor`, add a second `groupBy` constrained to `accountId: query.accountId` for the TRANSFER fee sum.

---

### M-15 · LOW · The free plan's 90-day history limit only applies to the list
`transactions/transactions.service.ts:497` (`get`), `accounts/accounts.service.ts` (`detail`), `budgets/budgets.service.ts:186-223`

**What is wrong.** `GET /transactions/:id` returns any old transaction, and the budget history shows six periods (up to about 6 months) on the free plan. This is a minor plan-limit leak.

**Fix.** Apply the same `limitedFrom` condition in `owned()` for `get`, unless the feature is meant to apply only to the list. Document which one is intended.

---

### M-16 · LOW (risk) · Deleting a debt or split also deletes repayments already received
`debts/debts.service.ts:226-236`, `splits/splits.service.ts:404-414`

**What is wrong.** This is documented, but surprising: deleting a debt (or the split that created it) deletes every DEBT_IN of the repayments, so cash already received disappears from the account.

**Example.** A friend repaid 300 in cash for a split, and the user deletes the split "to clean up". Cash drops by 300.

**Fix.** Refuse to delete a debt that has payments with transactions (409) unless the client sends `?withPayments=true`, or keep the payment transactions and detach them (`DebtPayment.transactionId` is already `SetNull`).

---

## Checked and found correct

- **Balance engine** (`accounts/balances.ts`): the SQL `movements` and `effectOn` agree for every type. EXPENSE and DEBT_OUT subtract. TRANSFER subtracts `amount + fee` from the source and adds `toAmount ?? amount` to the destination. INCOME, REFUND, ADJUSTMENT (signed) and DEBT_IN add. The 30-day account history walks back correctly from the live balance.
- **Transfers across currencies**: `toAmount` is required when the currencies differ and rejected when they match. The fee is in the source currency and counts as spending only in the source currency's totals. A transfer to the same account is rejected. The account currency cannot be changed after creation.
- **Adjust to real balance**: the difference is computed in BigInt and stored as a signed ADJUSTMENT with `excludeFromStats: true`. ADJUSTMENT is also outside `STAT_TYPES`, so it never reaches the stats.
- **Debt movements**: DEBT_OUT and DEBT_IN move balances and are outside `STAT_TYPES`, so they never count as spending or income. `movementType` gives the right direction for both LENT and BORROWED, at creation and at repayment. Debt rows cannot be edited or deleted through `/transactions`, and bulk delete skips them.
- **Refunds**: only expenses can be refunded. Partial and full refunds are capped at what is left (apart from the race in M-04). A refund cannot lower an expense below what was already refunded. Budgets match refunds through `refundOf.categoryId` and `refundOf.excludeFromStats`.
- **Split rounding**: `splitEvenly` and `proportionalShares` (largest remainder) always add up exactly to the total. Tax and service in basis points round half up in BigInt. `toBasisPoints` rejects more than two decimals. Percentages are limited to 0–30. Items need at least one assignee, so there is no division by zero. `subtotal` is always above 0.
- **Cairo calendar** (`lib/period.ts`), checked with Node 24 and real Africa/Cairo rules:
  - DST start (2026-04-24, where midnight does not exist): the day starts at 01:00 +3.
  - DST end (2026-10-29/30): that day is 25 hours long, and `daysBetween` stays an integer.
  - Weeks start on Saturday at 00:00 Cairo time.
  - Salary day 31 falls on Feb 28 or Feb 29 in leap years and on the 30th in 30-day months. Salary day 29 or 30 works across February. `previousPeriod` is right.
  - `addLocalMonths` keeps the anchor day (Jan 31 → Feb 28 → Mar 31). A yearly payment on Feb 29 returns to Feb 29 in leap years.
  - `z.iso.date()` rejects impossible dates such as 2026-02-30, so `parseDateKey` never overflows.
  - No module uses host-time-zone `Date` getters.
- **Budgets**: spent, remaining, percent (floor) and status (OVER only when remaining < 0, NEAR at or above `alertPercent`). `daysLeft` counts today and is at least 1. The daily allowance is never negative. Subcategories roll up. Fees count only when the fees category is chosen. Unarchiving checks the quota.
- **Recurring**: `settle` is atomic and idempotent (conditional `updateMany` on `nextDueDate` plus the unique `(recurringId, dueDate)`), and it deletes the orphan transaction on conflict. `undo` restores the due date and removes the transaction. Installments finish after `totalInstallments` payments (skips do not count). `remainingAmount` and `progressPercent` are right. `monthlyEquivalent` is right (weekly ×52/12, quarterly /3, yearly /12). DUE_SOON and OVERDUE boundaries are day-based.
- **Debts**: `remainingOf` clamps at 0. A due date given as a bare date is overdue only after its Cairo day ends. Settling several debts is all-or-nothing and checks the currency for every debt before paying. The amount cannot be lowered below what was paid.
- **Goals**: saved = deposits − withdrawals. A withdrawal cannot exceed what is saved (apart from the race in M-04). Removing a deposit that was already withdrawn is blocked. `completedAt` is synced on every change. The percent is capped at 100. The target is always above 0, so there is no division by zero. Unarchiving checks the quota and the single emergency fund.
- **Plan and safe-to-spend arithmetic**: pool = expected income − obligations − goals. Today's spending is kept apart from earlier spending. The daily allowance is never negative and `daysLeft` is at least 1. Status values: NO_INCOME, OVER, TODAY_USED. In the buckets, essentials take the rounding remainder, so the three buckets add up to income.
- **Health score**: every division is guarded (no income, no spending, no budgets). When no component can be scored, the score is `null` instead of dividing by a weight of 0. Scores are clamped to 0–100. Negative spending caps the savings rate at 100%.
- **Authorization and IDOR**: every service resolves records through `findFirst({ id, userId })` (accounts, categories, people, debts, payments under their debt, goals, contributions under their goal, recurring, splits, split participants under their split, budgets). Account and category references in transactions, recurring, debts, splits and budgets are owned by the same user. The list filters always include `userId`. The public split page only exposes its own participants.
- **Input bounds**: every client amount is an integer in `1..1e12` (`amountSchema`). Opening and adjusted balances are signed `±1e12`. Fees are `0..1e12`. Percentages and days are range-checked. Dates can be at most one day in the future. Totals, balances, shares and statuses are computed on the server and never taken from the client (the only client figures are the real amount paid, the refund amount and the fee, and each is capped).

## Summary

| Severity | Count |
|---|---|
| CRITICAL | 1 |
| HIGH | 4 |
| MEDIUM | 3 |
| LOW | 8 |

Top 5:
1. **M-01**: a split paid from an account charges only the user's share plus the shares that became debts. Shares of participants without a person stay in the balance, and a test asserts this.
2. **M-02**: a refund of an expense excluded from stats still lowers spending on the dashboard, in the plan, safe-to-spend and health.
3. **M-03**: safe-to-spend groups obligations by due date and spending by payment date. Paying early counts the money twice, and paying late takes the whole amount out of today's allowance.
4. **M-04**: concurrent refunds, debt payments and goal withdrawals can overshoot their limits, which creates money.
5. **M-05**: deleting a transfer's destination account puts the money back in the source account.
