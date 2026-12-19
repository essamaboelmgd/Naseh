# Phase 6 (server): net worth, holdings, prices, alerts

Server only. Web and mobile are built later from `shared/openapi.json`. Every number a screen shows comes from the API; clients only format. Money is integer piastres (`BigInt` in the database and in every calculation, a JSON number on the wire). Rates and changes are basis points (550 is 5.50%).

For the owner's review of the financial logic: section 3 (formulas) and section 4 (assumptions).

## 1. Endpoints

All under `/v1`, bearer token, errors in the usual `{ error: { code, message, details } }` shape. Another user's id always answers `404`.

### Net worth

| Method and path | What it returns |
|---|---|
| `GET /net-worth?range=1m\|3m\|6m\|1y\|all` (default `3m`) | Net worth, assets total, liabilities total, allocation (basis points, sums to exactly 10000), liability items, growth `series`, `change` over the range, `monthChange` (about one month), `pricesStale`, balances in other currencies. Reading it also writes today's snapshot. Figma D4 and W12. |
| `GET /gold` | The gold screen (D5): total value, cost, profit, total grams, week change of the price, day change of the user's gold, one row per karat (24, 21, 18: price per gram, day and week change, the user's grams and value), the pound row, the gold holdings and the gold alerts. Works before any price exists (`hasPrice: false`). |

### Holdings

| Method and path | Notes |
|---|---|
| `GET /holdings?kind=STOCK,CERTIFICATE,CRYPTO&includeClosed=` | Holdings valued at today's prices plus a `summary` (value, invested, profit, profit bp, realized profit, day change, monthly fixed income of the certificates, `pricesStale`, totals per kind). `kind` is a comma list. D6 "all" tab is `STOCK,CERTIFICATE,CRYPTO`. |
| `POST /holdings` | `201`. Body is a union on `kind`: `GOLD`, `STOCK`, `CRYPTO`, `CERTIFICATE`, `REAL_ESTATE`, `OTHER`. Counts against the plan quota. |
| `GET /holdings/:id` | The holding and its trades. |
| `PATCH /holdings/:id` | Rename, note, correct quantity or cost (no trade recorded), new manual value, change certificate terms, `closed` true or false for certificates and manual assets. |
| `DELETE /holdings/:id` | `204`, trades go with it. |
| `POST /holdings/:id/buy` | `201`, quantity and cost are added, the average cost follows. |
| `POST /holdings/:id/sell` | `201`, records the realized profit of the units sold; selling everything closes the holding. |

Create bodies:

- `GOLD`: `goldForm` `GRAMS` (default) with `karat` 24, 21 or 18, or `POUND` (always 21 karat). `quantity` is a decimal string (grams up to 3 decimals, pounds up to 2). Cost: `averageCost` (per unit) or `totalCost`, exactly one. Optional `name`, `note`, `boughtAt`.
- `STOCK`: `symbol` (upper-cased), `quantity` whole shares, cost as above, optional `name` (for example the Arabic company name).
- `CRYPTO`: `symbol`, `quantity` up to 8 decimals, cost as above.
- `CERTIFICATE`: `name`, `principal`, `annualRateBp` (2700 is 27%), `startDate`, `endDate` (`YYYY-MM-DD`), `payoutFrequency` `MONTHLY | QUARTERLY | SEMI_ANNUAL | ANNUAL | AT_MATURITY`.
- `REAL_ESTATE` and `OTHER`: `name`, `manualValue`, optional `totalCost`.

Quantities travel as decimal strings (`"0.0042"`, `"12.5"`) so no float ever carries a quantity. Costs, prices and values are integers. `totalCost` may be `0` (a gift); every other amount must be positive. Limits: amounts up to 10 billion pounds, prices up to 1 billion pounds per unit, quantities up to a billion units.

A holding's `priceStatus` is `FRESH`, `STALE`, `MISSING` (no price recorded yet, value falls back to cost and `valueSource` is `COST`) or `NOT_APPLICABLE` (certificates and manual assets).

### Prices and alerts

| Method and path | Notes |
|---|---|
| `GET /prices?kind=GOLD\|STOCK\|CRYPTO` | Latest price per instrument with `asOf`, `stale`, `source`, `dayChange`, `weekChange`. Gold shows 24, 21, 18 and POUND. Clients use it to suggest symbols and names. |
| `GET /price-alerts` | The user's alerts with the current price. |
| `POST /price-alerts` | `{ kind, symbol, direction: ABOVE\|BELOW, target }`. Gold symbols: `24`, `21`, `18`, `POUND`. |
| `PATCH /price-alerts/:id` | Change `target` or `direction`, pause (`enabled: false`) or re-arm (`enabled: true`). |
| `DELETE /price-alerts/:id` | `204`. |
| `GET /price-alerts/events` | The latest 50 alerts that fired. Phase 10 reads these rows to send pushes. |

### Admin (admin role)

| Method and path | Notes |
|---|---|
| `GET /v1/admin/prices` | Every priced instrument with age and source. |
| `PUT /v1/admin/prices` | `{ prices: [{ kind, symbol, price, name?, asOf? }] }`, 1 to 100 entries. Gold accepts symbol `24` (the base price per gram of 24 karat) and optionally `POUND`. Returns the updated prices and how many alerts fired. Writes an audit row `prices.set`. |

## 2. Where the numbers on the Figma screens come from

| Screen element | Field |
|---|---|
| D4 net worth, "+9,800 in 3 months", W12 "5.5%" | `netWorth`, `change.amount`, `change.bp`, `change.since` |
| D4 / W12 chart, range tabs | `series` with `?range=` |
| D4 allocation bars, W12 donut percentages | `allocation[].total`, `.shareBp`, `.count`; `grams` on GOLD ("42 grams"); "4 accounts" is the CASH_BANK `count` |
| D4 "obligations and debts on you", W12 "on you" list | `liabilities.total`, `liabilities.items[]` (`name`, `amount`, `paidCount` of `totalCount`, `remainingCount`, `last4`, `dueDate`, `personName`) |
| D5 value today, "+2.4% this week", grams | `/gold` `value`, `weekChangeBp`, `totalGrams` |
| D5 per karat price, "+35 today", "you have 10 g" | `karats[].pricePerGram`, `.dayChange.amount`, `.grams` |
| D5 "last update 10:30" | `asOf`, `stale` |
| D5 alert toggles | `alerts[]` (`enabled`, `direction`, `target`) |
| D5 "I bought gold" / "Sell" | `POST /holdings` or `/buy`, `POST /holdings/:id/sell` |
| D6 value, total return, "+11.6%" | `/holdings` `summary.value`, `.profit`, `.profitBp` |
| W13 "paid" | `summary.invested` |
| W13 "fixed monthly return 1,125" | `summary.monthlyFixedIncome`, `certificate.monthlyIncome` |
| D6 stock row "40 shares, average 72", "+4.2%" | `quantity`, `averageCost`, `dayChangeBp` |
| D6 certificate row "due Mar 2027", "+27% a year" | `certificate.endDate`, `certificate.annualRateBp`, `certificate.payoutAmount` |
| W13 table: quantity, average, current price, value, profit | `quantity`, `averageCost`, `unitPrice`, `value`, `profit` |
| W13 "notify me if below 78" | `/price-alerts` |

## 3. Formulas

All divisions round half away from zero (`divRound`), once, at the last step.

- **Karat price.** `price(karat) = round(base24 x karat / 24)`. 21 karat is 7/8 of 24 karat, 18 karat is 3/4. Only the 24 karat price is stored.
- **Gold pound.** 8 g of 21 karat, which is exactly 7 g of 24 karat, so `pound = 7 x base24` (exact). An admin can store a pound price (symbol `POUND`) and it then wins; dealers sell pounds above their gold content.
- **Holding value** (gold, stock, crypto). `round(quantity x unitPrice)`, with the quantity held as an integer scaled by 10^8. Gold grams use the already rounded karat price so a screen's multiplication matches. No price recorded: value is the cost and `priceStatus` is `MISSING`.
- **Profit.** `value - costBasis`. Profit in basis points is `round(profit x 10000 / costBasis)`, `null` when the cost is 0 or unknown. Holdings without a cost (real estate with no cost) are left out of the summary's invested and profit.
- **Average cost.** `round(costBasis x 10^8 / quantity)`; `costBasis` is the stored total.
- **Cost from an average.** `totalCost = round(quantity x averageCost / 10^8)`.
- **Buy.** `quantity += q`, `costBasis += amount`.
- **Sell.** `costSold = round(costBasis x q / quantity)` (exactly `costBasis` when everything is sold), `realizedProfit = proceeds - costSold`, `costBasis -= costSold`. Selling all closes the holding.
- **Day change.** Newest price minus the newest price recorded before today's Cairo midnight. Shown only when a price was recorded today, otherwise `null`. A holding's day change is `round(quantity x price change)`.
- **Week change.** Newest price against the newest price recorded 7 days ago or earlier; `null` when none.
- **Stale.** Older than 48 hours for gold and crypto, 96 hours for stocks (the exchange is closed on Friday and Saturday).
- **Certificate interest.** Simple interest on actual days: `interest(days) = round(principal x rateBp x days / (10000 x 365))`. Day 0 is the start date, so nothing accrues on the first day or before it; days run to today, capped at the term. Payout dates are start + k months on the start day (the last day of a shorter month), then the end date. The advertised payout per period is `round(principal x rateBp x months / (10000 x 12))` (50,000 at 27% monthly is 1,125) and `monthlyIncome` is `round(principal x rateBp / 120000)`.
- **Certificate value.** `principal + unpaid interest`, where unpaid interest is the interest accrued since the last payout date that has passed (`accrued(today) - accrued(lastPayout)`). At or after maturity all interest counts as paid, so the value is the principal. The holding's `profit` is the whole interest earned so far (paid and unpaid).
- **Allocation.** Largest remainder: each class gets `floor(total x 10000 / sum)`; the leftover units go to the largest fractional remainders (ties: larger total, then the fixed class order). The shares always add up to exactly 10000. Asset classes: GOLD, CASH_BANK, CERTIFICATE, STOCK, CRYPTO, REAL_ESTATE, OTHER, RECEIVABLE.
- **Net worth.** `assets - liabilities`, may be negative.
  - Assets: positive balances of active accounts that count in the total and use the user's currency; holdings at their value; what is still owed to the user on debts kept in net worth (RECEIVABLE).
  - Liabilities: negative balances (credit card balances are `CREDIT_CARD`, other negative balances `OVERDRAFT`); what is still owed on borrowed debts kept in net worth (`DEBT`); the remaining installments of running installment plans, `remaining count x amount` (`INSTALLMENT`).
  - Debts, cards and installments are read through the existing services (`remainingOf`, accounts list, recurring installment progress); nothing is duplicated.
- **Change.** `current - baseline`, in basis points of the baseline (`null` when the baseline is not positive). The baseline is the last snapshot on or up to 7 days before the range start, else the first snapshot after it; `since` says which day that was. No snapshot other than today: `change` is `null`.

## 4. Assumptions to confirm

1. **Gold, stock and crypto trades can move an account balance.** Pass `accountId` on creation, buy or sell to debit or credit an active EGP account owned by the user. The profile must also use EGP. Linked trades do not count as income or spending. Omitting the account records the holding only, so the owner must reconcile the account separately. Certificates and manual assets remain unlinked. Linked holdings cannot be financially corrected or deleted through the API. Account deletion and changing the profile away from EGP are blocked while linked trades exist. Trade reversal and request idempotency are still open work. Certificate payouts reach an account when recorded separately as income.
2. **Certificate value excludes paid interest** (design shows 50,000 for a 50,000 certificate). Interest uses 365 days a year; simple interest, no compounding. The advertised payout is nominal (rate / 12 per month) while accrual is by actual days, so a 31-day month accrues slightly more than the nominal payout.
3. **Matured certificates stay in net worth at principal** until the user closes them (`PATCH { closed: true }`) because the money has not yet been recorded in an account.
4. **A future-dated certificate counts at its principal** with status `PENDING`.
5. **Gold karat weight is not normalized**: `totalGrams` and the allocation `grams` add raw grams (a pound counts 8 g), as in the Figma "42 grams".
6. **Prices are integer piastres per unit.** A coin priced under 0.01 EGP cannot be stored. Crypto is priced directly in EGP by the admin; there is no conversion.
7. **Prices are manual only** (admin console API). `PriceFetcher` is the interface for a future live source; none ships, so no key, secret or paid service exists. All prices, manual or fetched, take the same path (`PriceUpdates.publish`): store, then check alerts.
8. **Alerts**: fire when the price is at or beyond the target (`>=` or `<=`) at a price update, once. They stay `TRIGGERED` until re-armed (`enabled: true` or a new target). Creating or re-arming an alert whose target is already met is refused (`ALREADY_MET`). At most 20 alerts per user on every plan. An alert without a recorded price is allowed. Pushes are not sent; each firing stores a `PriceAlertEvent` for phase 10.
9. **Quota**: the free plan keeps 5 open holdings (plan limit key `holdings`, editable per plan in the admin console; Premium and Family are unlimited). Closed holdings do not count; reopening one is checked against the quota. Exceeding it answers `402 PLAN_LIMIT_REACHED` with `details.limit = "holdings"`.
10. **Snapshots are lazy plus a job.** `GET /net-worth` rewrites today's snapshot (Cairo day). `npm run networth:snapshot -w server` writes one for every active user; run it daily from the host's scheduler. A user who never opens the app gets no history until the job runs. There is no backfill before the first snapshot.
11. **Only the user's own currency counts.** Holdings are valued in EGP. Foreign assets appear in `otherCurrencies`, and foreign liabilities appear in `otherCurrencyLiabilities`. Neither is converted or included in the main total.
12. **No stock catalog.** The user (or the admin's price entry) supplies the company name.
13. **Computed values can exceed the input limit.** Values outside the exact JSON integer range are rejected with `VALUE_OUT_OF_RANGE`.
14. **Dashboard unchanged.** No Figma home frame shows net worth data; the home hero only links to the net worth tab.

## 5. Operations

- Migration `20261216090000_net_worth` adds the tables and sets the free plan's `holdings` limit to 5.
- No new environment variable; `.env.example` is unchanged.
- First run: an admin enters prices with `PUT /v1/admin/prices`. Until then holdings show `priceStatus: MISSING` and value at cost.
- Tests: `test/holdings.test.ts`, `test/prices.test.ts`, `test/net-worth.test.ts` (real PostgreSQL), unit tests for the certificate interest, allocation and rounding helpers next to their code.
