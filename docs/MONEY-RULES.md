# Money rules

What the server guarantees about money. Every rule below has a test in `server/test/money-*.test.ts`.

## Split bills

- When you pay a split from an account, the account is debited the full bill.
- Only your own share counts as spending.
- Every other share becomes money owed to you. A participant without a saved person gets one created from their label.
- "Create people" only means: reuse a saved person with the same name instead of adding a new one.
- When someone else pays, your share is a borrowed debt. Repaying it from an account records an expense in the split's category, so it counts as spending on the day you pay.
- A bill, or its total, above the amount cap is refused.
- The expense a split created cannot be deleted or have its amount or account changed. Delete the split instead.
- A split or a debt that has repayments which moved money cannot be deleted. Undo the repayments first.

## Refunds

- A refund counts the same way as the expense it refunds: if the expense is excluded from stats, so is the refund, and switching the flag on the expense switches its refunds too.
- Refunds never exceed what is left of the expense, even when requests arrive at the same moment.

## Bills, safe to spend and the plan

- A paid bill belongs to the period its money left the account in. It is an obligation of that period and of no other, and its payment is never counted as everyday spending.
- A bill paid outside the app belongs to the period of its due date.
- An open overdue bill counts once, in the current period.
- Paying a bill early or late therefore changes safe to spend by the same amount as paying it on time: once.
- A goal sets aside at most what is still missing, never more than its monthly contribution.
- A bill payment's amount follows edits to its transaction, and the transaction cannot be deleted. Undo the payment instead.

## Concurrency

- Refunds, debt payments, goal deposits and withdrawals, debt edits, transaction edits and balance adjustments lock the row they check, so two simultaneous requests cannot both pass the same check.

## Accounts

- An account that has transfers cannot be deleted, because the other side of each transfer would change. Archive it instead (error reason `HAS_TRANSFERS`).
- Unarchiving an account counts against the plan limit like creating one.

## Currency

- There are no exchange rates. Budgets, the recurring summary, debt totals, splits and the health score work in the user's main currency only.
- Amounts in other currencies are left out of those totals, never treated as the main currency. People balances list them separately.
- New debts, recurring payments and splits default to the main currency.

## History

- The free plan sees 90 days: the transaction list, a single transaction and the budget history all stop there.
- Transfer fees belong to the account that paid them, so filtering by the receiving account shows no fee.
