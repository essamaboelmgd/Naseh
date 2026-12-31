# Admin console and manual billing

What the owner runs the business with. All rules live in the server; web and app render what the API returns. Money is integer piastres, EGP only. Days are Cairo days (`lib/period.ts`). Every admin write adds an `AuditLog` row in the same database transaction. Every admin route uses `access: 'admin'`.

## Plans

`Plan.code` is text. `FREE` and `PREMIUM` are built in: trials and admin access use `PREMIUM`, everyone without a subscription is on `FREE`. Neither can be deleted; `FREE` cannot be hidden or priced. `FAMILY` stays hidden from clients that list plans (`active = false`).

A plan has `name`, `nameEn`, `description`, `descriptionEn`, `monthlyPrice`, `yearlyPrice`, `customDays` + `customPrice` (one fixed-length option, both or neither), `limits`, `sortOrder`, `active`, `highlighted`. A price of 0 on a paid plan means that length is not sold. A plan that any subscription, order, code or offer points to is archived instead of deleted; the response says which happened.

- `GET /v1/plans` active plans. `GET /v1/admin/plans` all, each with `subscribers` (live) and `deletable`.
- `POST /v1/admin/plans` (server makes the code from a random suffix, `PLAN_XXXXXXXX`), `PATCH /v1/admin/plans/:code`, `DELETE /v1/admin/plans/:code` -> `{ result: 'deleted' | 'archived' }`.
- `Subscription` and `Me` responses add `planName`, `planNameEn`.

## Subscription orders (paid by hand)

There is no card payment. The user sends money to one of the methods the admin published, then sends a request; an admin checks the money arrived and approves.

`SubscriptionOrder`: user, plan, `term` MONTH | YEAR | CUSTOM, `days`, `listPrice`, `discount`, `amount`, promo code, `status` PENDING | APPROVED | REJECTED | CANCELED | REFUNDED, `source` USER | ADMIN, `method` (label snapshot), `reference` (the number or name they paid from), `note`, reviewer, `reviewedAt`, `reviewNote`, `subscriptionId`.

User:
- `GET /v1/billing/methods` active payment methods `{ id, name, account, instructions }`.
- `POST /v1/billing/quote` `{ planCode, term, promoCode? }` -> `{ listPrice, discount, amount, days, promoCode }`.
- `POST /v1/billing/orders` `{ planCode, term, promoCode?, methodId, reference, note?, expectedAmount }`. 409 `PRICE_CHANGED` when the amount differs from `expectedAmount`; one PENDING order per user (409 `ORDER_PENDING`), enforced by a partial unique index.
- `GET /v1/billing/orders` own orders. `POST /v1/billing/orders/:id/cancel` own PENDING only.
- A 100% discount still goes through a request (amount 0, no reference needed).

Admin:
- `GET /v1/admin/orders?status&search&from&to&page` + `counts` per status.
- `POST /v1/admin/orders/:id/approve` `{ days?, amount?, note? }`, `/reject` `{ reason }` (shown to the user), `/refund` `{ reason, endSubscription }`.
- `POST /v1/admin/orders` custom charge: `{ id, userId, planCode, days (1..3660), amount, method?, note? }`; approved at once, amount may be 0 for a gift. `id` comes from the form, so a double press makes one order.
- `GET/PUT /v1/admin/payment-methods` the ordered list.

State changes lock the order row, so two admins cannot approve twice. Approval activates the plan: same paid plan still running -> the new days start when it ends; otherwise (free, trial, other plan) -> starts now. Approve and reject send the user a notification. Revenue is APPROVED orders by `reviewedAt`; a refund is subtracted on the day it is made.

A refund with `endSubscription` takes back only the days of that order that were not used yet, and moves later orders on the same plan earlier by the same amount, so their own days stay whole. A plan that replaced the refunded one is not touched. An order whose `reference` was used before is flagged `referenceReused` for the admin. Deleting an account empties `userId` on its orders; the payment stays in the reports.

## Codes

`PromoCode`: `code` (stored upper case, unique, `A-Z0-9-_`, 3..32), `kind` DISCOUNT_PERCENT | DISCOUNT_AMOUNT | SIGNUP_GIFT, `value` (percent 1..100 or piastres), `planCode` (required for a gift, optional limit for a discount), `days` (gift), `startsAt`, `endsAt`, `maxUses`, `active`, `note`. One signup gift per person ever, whatever the code. One use of each code per person (`PromoRedemption` unique on code + user). A rejected or canceled order gives its use back. Uses are counted under a row lock on the code.

- A signup gift works only for accounts created in the last 30 days with no paid subscription before: `POST /v1/billing/redeem` `{ code }`.
- Admin: list with uses and money discounted, create, edit (kind and value are fixed after the first use), delete when unused, otherwise deactivate.
- A code never opens the waitlist.

## Offers

`Offer`: `name`, `message`, `audience` NEW_ACCOUNTS (created inside the window) | NEVER_RECORDED (no transaction yet) | NEW_OR_NEVER | FOUNDERS (phone or email is on the waitlist at position 1..500) | ALL_FREE, `planCode`, `days`, `startsAt`, `endsAt`, `active`. The person must be on the free plan and not have taken this offer. They see it and tap to take it: `GET /v1/billing/offer` -> offer or null, `POST /v1/billing/offer/:id/claim`. Admin sees claims per offer. Only an offer nobody took can be deleted (`DELETE /v1/admin/offers/:id`); switch off the others.

FOUNDERS matches only a phone or email the person has confirmed, and checks nobody else claimed for that waitlist entry (`OfferClaim.waitlistEntryId` unique).

## Ledger and finance

`LedgerEntry`: `kind` EXPENSE | AD_SPEND | DISTRIBUTION, `amount`, `day`, `category` (expense), `partner` (distribution), `utmSource`, `utmCampaign`, `impressions?`, `clicks?` (ads), `note`, creator. Create, edit, delete; each audited with the old values.

`GET /v1/admin/finance?from&to`: revenue, refunds, expenses, adSpend, distributed, `net = revenue - refunds - expenses - adSpend`, `available = net - distributed` (available is always all time), revenue by plan and by method, and a series per day (range up to 62 days) or per month. `GET /v1/admin/ledger` paged with kind filter.

## Marketing

`GET /v1/admin/marketing?from&to&groupBy=source|campaign`: visits, waitlist joins, accounts, payers, revenue, spend, conversion, CAC (spend / payers), ROAS (revenue / spend), CTR, CPC, CPM (only when impressions or clicks were typed). A ratio with a zero divisor is null. Revenue belongs to the source the account came from. It leaves out refunded orders, admins and demo accounts, so a later refund lowers an earlier period; the finance page is the one that dates each refund. CAC divides by people who paid for the first time in the range.

`User` gains `governorate`, `utmSource`, `utmMedium`, `utmCampaign`, `utmContent`, `referrer` (host only), `signupClient` (web | android | ios). Sign-up routes take an optional `attribution`; the waitlist entry with the same phone fills what is missing. `governorate` is asked in setup and can be changed in settings.

## Analytics

`GET /v1/admin/analytics?from&to` (max 366 days) with the same-length period before: new accounts, accounts that recorded, that paid, activation rate; funnel of the accounts created in the range (created, finished setup, added an account, recorded, recorded on 3 days, paid); sign-ups and people recording per day; recorded transactions, counted on the day they were recorded; governorates; sources; clients; orders by status. Admins and demo accounts are left out here and in the overview.

## Users

`GET /v1/admin/users/:id` adds attribution, governorate, client, email/phone confirmed, orders, codes and offers taken, total paid, devices (user agent, address, last used) and the waitlist entry. `GET /v1/admin/users/:id/finance` returns accounts with balances, budgets, goals, debts, recurring, holdings and the last 50 transactions, read only. Opening it writes `user.viewFinance` to the audit log. Bank message texts, assistant questions, password hashes and tokens are never returned.

`GET /v1/admin/users` adds filters `governorate`, `source`, `from`, `to` and shows governorate and source.

## Block list

`BlockEntry`: `kind` PHONE | EMAIL | IP, normalized `value`, `reason` (required), `expiresAt?`, creator, `createdAt`. Unique on kind + value.

- A blocked phone or email cannot sign up, sign in, ask for a code or join the waitlist. Adding one ends the sessions of the matching account. Without an end date it also suspends the account, and removing the entry does not bring the account back by itself; the response says so. With an end date the account opens again when the block is over.
- A blocked address gets 403 `BLOCKED` on every route except `/health`. The list is cached in memory for 15 s and refreshed on every change. An admin cannot block the address they are using, or their own phone or email. Egyptian mobile networks share one address between many people, so an IP entry expires after 7 days unless the admin picks another date.
- `PATCH /v1/admin/blocks/:id` `{ reason }` changes only the reason, and is written to the audit log as `block.update`. To block another value or date, remove the entry and add a new one.
- `POST /v1/admin/users/:id/block` `{ reason, includeIp }` adds phone, email and optionally the last address in one step. A private address, or the admin's own, is skipped.
- `Session.ip` stores the address of the last use.

## Notifications from the admin

`Broadcast`: `title` (max 120), `body` (max 500), `link` (an in-app path, or null), `audience` ALL | FREE | PAID | GOVERNORATE | SELECTED, filter, recipient count, creator. `POST /v1/admin/broadcasts` makes one `Notification` per person with source key `broadcast:<id>` in batches; an `Idempotency-Key`-like client `id` stops a double send. `POST /v1/admin/broadcasts/preview` returns the count. The list shows sent and read counts. `Notification` gains `link`.

## Stocks

`STOCKS_ENABLED` (default false). While false, `GET /v1/public/launch` returns `stocks: false`, clients mark stocks "قريبًا", and creating a STOCK holding or a stock price alert returns 409 `COMING_SOON`. Existing stock holdings stay visible and editable.

While true, `naseh-stock-refresh` stores the Egyptian Exchange closing prices after each session (`prices:refresh -- stocks`), so the prices page needs no typing for stocks. A share is stored when it traded in the session and averages at least 100,000 EGP a day over 30 days. Prices keep a thousandth of a piastre in `PriceQuote.milliPrice`; `price` stays in whole piastres. A share that has not been stored for 30 days leaves the user list and stays in the admin list. Dollar shares are a separate feed, so a missing exchange rate does not hold back the rest.

The dollar rate and the crypto prices come from [exchange-api](https://github.com/fawazahmed0/exchange-api), public domain (CC0), so no screen has to name a source. It publishes once a day: gold still follows its own live ounce price, crypto prices move once a day. Data older than four days is refused and the last stored price stays.
