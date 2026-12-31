# Naseh work log

## 2026-12-31 · Claude · Guided web tour, sections hub in the app, open price source (0.1.17)

Owner request: finish what 0.1.16 listed as not done, remove the price source credit, make the website tour walk through the pages like the app does, and make the app easier to find your way in.

- **Split repayments.** Whether a person has paid their share now follows the payments left on their debt, so deleting or lowering a payment reopens the share, in the bill and on its public page. Deleting the debt settles the state the same way.
- **Opened up.** A refund's amount can be edited up to what other refunds leave of the expense. A certificate redemption can be undone (`DELETE /holdings/:id/redemption`).
- **Still locked, on purpose.** The money of a split expense, a refund's account and category, a bill payment, built-in plans, codes and offers already used, trades recorded before a manual correction.
- **Prices.** The dollar and coins now come from exchange-api (CC0, no credit required). The former sources asked for a visible credit on their free tiers, so the line could not just be hidden. What changes: coins update once a day instead of every half hour, TON is gone, and it is a community project that does not say where its numbers come from.
- **Web tour.** `features/tour`: 21 steps, each opens its page and lights up the part it explains. It never starts by itself, and asks first when the settings form has unsaved changes.
- **App navigation.** The plan tab became «الأقسام»: every page in five groups, with a search that knows everyday words. Home lost its separate budget, goal, debt and flow cards for one card with a line each. Delete account is the last thing in settings. The app tour does not start over a page opened from a notification.
- **iPhone.** The unsigned build is packaged as `naseh-unsigned.ipa`; the guide explains the home screen install and Sideloadly with a free Apple ID. Neither was tried on a device.
- **Independent review.** Codex and a Claude reviewer read work they had not written. Fixed: a deleted debt could leave a share falsely settled; the hub search missed words such as «ميزانية»; Home could say two zero totals were equal while a debt was late; amounts lost with the old cards; the tour could drop unsaved settings; the app tour could cover a page opened from a notification; two tab labels touched at large text; wrong plural of days; page names that differed from their tile.
- **Not changed.** Replaying the exact request of a redemption after it was undone returns the first answer. It is how idempotency keys work across the API, and a new press uses a new key. The Home figure tabs stay visible with no accounts, because the first run tour points at them.
- **Verification.** On this Windows machine. Server: 819 tests passed, then the split tests again (23) after the deleted-debt fix. Web: 472 component tests. Playwright: every spec file passed at 390, 768 and 1440, in three runs; the net worth, goals, debts and corrections ones ran before the last small fixes. App: 760 tests; 193 goldens, 35 of them redrawn after the gold icon, page names and Home lines changed. `tsc`, ESLint, Prettier and `dart analyze` clean.
- **Production.** Backup `~/backups/naseh-2026-12-31-0008.dump`, no migration. API and site answer, the new redemption route refuses a visitor, one price run stored 15 coins and gold from the new source. From outside only 22, 80 and 443 answered of the ten ports tried. CI, the Android release and the iOS unsigned build passed; `naseh-unsigned.ipa` is on the release page.
- **On the Android emulator.** A debug build of the released code against a local server: the 22 tour steps from start to end, five hub pages opened and came back, the hub search. The published APK 0.1.17 installed, opened and reached the live server's sign-in page.
- **Not checked.** The live tour behind a sign-in (nobody was signed in, and no password was typed), a real phone, an iPhone, a screen reader.

## 2026-12-30 · Claude · Edit and delete everywhere, new pickers, daily habits (0.1.16)

Owner request: add the edit and delete actions that were still missing, say whether shares work, search while choosing a share, restyle every dropdown on the web and in the app, and add a daily habits table on both.

- **Edit and delete.** Now possible: goal contributions, debt payments, buys and sells of an asset, single notifications or all read ones, the reason and end of a block, an unused offer, a family invitation, expense and income categories (with archive), the name of a split bill. Correcting a payment or a trade also moves the linked account balance. Rules are in `MONEY-RULES.md`.
- **What stays locked, on purpose.** The money of a split expense, a bill payment (undo it from the bill), refunds, a redeemed certificate, built-in plans, codes and offers already used. A trade recorded before a manual correction of the quantity cannot change either.
- **Pickers.** One dropdown for the whole web (`SelectPopup`) and one for the app (`NasehSelectField`), with search in long lists. A share is chosen from the list by Arabic name, English name or symbol, with the last close beside it.
- **Habits.** `/habits` on the web and in the app: one row per habit, one column per day, weekly target, streak, month summary. Migrations `20261231000000_habits` and `20261231010000_notification_dismissed`.
- **Independent review.** Two Claude reviewers and Codex read work they had not written and reported 10 findings on the web, 13 in the app and 1 on the server. The server finding was wrong: a manual correction is already refused while a trade moved an account; a test now holds that. The rest are fixed. The serious ones: every certificate or fund return failed on the web because its request had no idempotency key; an expense of a split bill could never be saved, on the web or in the app; correcting only the quantity of a trade kept the old total in the app; a refused delete showed its message behind the sheet.
- **Found while testing the fixes.** The transaction card on the web kept the old note after an edit; the new dropdown had lost its phone and dark styles in the record form; the shade behind a window was light in dark mode; the record form offered voice and receipt shortcuts while editing. All fixed.
- **Second review of the fixes (Codex).** Two findings. An entry whose category or account was archived later could not be edited, not even its note: fixed on the server, money still needs an active account. The other (a day tapped while the next month loads) is not a defect: the screen shows the month it writes to.

- **Verification.** On this Windows machine. Server: 813 tests passed, then the transaction and split tests again (48) after the archived-entry fix. Web: 456 component tests before that fix, the transaction ones again after it. Playwright: every spec file passed at 390, 768 and 1440, in separate runs; one admin test had to be adjusted because the new delete button carries the notification title. App: 632 tests and 180 goldens passed. `tsc`, ESLint, Prettier and `dart analyze` clean.
- **Production.** Backup `~/backups/naseh-2026-12-30-1612.dump`, both migrations applied, API and site answer, `/v1/habits` refuses a visitor, the evening price run stored 236 shares. From outside only 22, 80 and 443 answered of the ten ports tried. CI passed. The published APK was installed over 0.1.14 on the emulator, opened and reached the live server; the first start took 30 to 45 s on the emulator without a graphics card, the next one 2.3 s (one measurement; the emulator then crashed).
- **iOS build.** 0.1.14 and 0.1.15 never built: GitHub had no free macOS machine for 15 minutes. It is not a code error. The unsigned 0.1.16 build passed; it was not run on a device.
- **Not checked.** A real phone, iOS, a screen reader, the 360 px calendar as an image. Editing or deleting the repayment of one split participant still leaves that person marked as settled (older behaviour).

## 2026-12-30 · Claude · Stocks switched on, empty space under admin pages (0.1.15)

Owner request: closing prices of the active Egyptian shares once a day after the exchange closes, switched on in the product; fix the admin page that kept scrolling below its content.

- **Prices.** `naseh-stock-refresh` runs Sunday to Thursday at 13:15 and 16:15 UTC (the second run covers a failed first one). It reads TradingView's public screener, the source the owner chose. A share is stored when it traded in the session and averages at least 100,000 EGP a day. Nothing is stored before 14:50 Cairo, so a moving price is never saved as a close. `EODHD_API_KEY`, when set, replaces this source.
- **Exact prices.** 25 of 299 listed shares were priced finer than a piastre, so `PriceQuote.milliPrice` keeps thousandths and valuations use it. Migration `20261230120000_exact_share_price`.
- **Search.** Web and app find a share by Arabic name, English name or symbol and show the last close. The admin prices page has a search box and a scrolling list.
- **Admin empty space.** The chart's hidden table for screen readers stretched the page. `expectNoSpaceBelowPage` fails on the old chart and passes on the new one at 390, 768 and 1440.
- **Security card (owner screenshot).** The number was shown as `201062772291+`, and all three link buttons led nowhere: no SMTP, no SMS provider and no Google client on the server. The card now shows the number and email on their own rows and offers a change only while the server can confirm it. The password button says "change" when there is one (`User.hasPassword`). The app's sign-in methods screen follows the same rule.
- **Independent review.** Codex (read only) found: a failed exchange rate held back every share, an older dollar close could be rewritten with a newer rate, the admin search stopped at eight results. All three fixed. It also advised against TradingView because its terms license the data for display only; the owner had already chosen it, and the licensed alternative stays one setting away.

- **Verification.** Local: server 776 tests before the security card change, then 42 account tests after it; web 380 component tests; Flutter goldens 174. CI on the released commit passed: server, web (96 Playwright), app without goldens. The full Flutter run failed once on the English coverage test (letters inside the search code); fixed and rerun with the sign-in tests.
- **Production.** Backup `~/backups/naseh-2026-12-30-1051.dump`, migration applied, `STOCKS_ENABLED=true`, `/v1/public/launch` answers `stocks: true`, only 22, 80 and 443 open of the eight ports tried. A run during trading stored 0 prices, as intended.
- **Not checked.** Anything behind a sign-in on production, a real phone, iOS.

## 2026-12-30 · Claude · Release 0.1.14, admin and web review merged

Owner go-ahead: `feat/admin-web-review` merged into `main` and released (server, web, Android 0.1.14+14).

- Backup before the change: `~/backups/naseh-2026-12-30-0344.dump`. Migration `20261230000000_admin_billing` applied on production. It was rehearsed on a local copy of the old schema, not on a copy of production data, because the database user cannot create a database.
- Checked after the release: API health, plans and sign-in methods; the public pages in a browser at 1440 and 390; admin routes refuse a visitor; both accounts and the waitlist entry are still there; from outside only 22, 80 and 443 answered of the eight ports tried. The published APK was installed over 0.1.13 on the emulator and reached the live server.
- Not checked on production: anything behind a sign-in, because the passwords belong to the owner.
- The first CI run failed only because the generated token file had been reformatted (same values). It was regenerated and CI passed. The iOS build had not started when this was written.
- Before anyone can pay: add the real InstaPay and Vodafone Cash numbers in the admin payment methods page.

## 2026-12-30 · Claude · Web and admin review, manual subscriptions, matching app changes (branch `feat/admin-web-review`)

Owner request: darker green, stocks "coming soon", newer wiqa, the setup page and the overview redone, the web reviewed the way the app was, an admin that covers money, marketing, people, blocks, codes, offers, notifications and plans, and the same changes in the app.

- **Admin.** New pages: finance, marketing, analytics, subscription requests with a custom charge, plans, payment methods, discount codes and gift coupons, offers, block list, sending notifications. The person page shows everything on file, including where they came from. Rules are in `ADMIN.md`.
- **Subscriptions.** People send a request with the payment method and the number they paid from; an admin approves, rejects with a reason or refunds. A refund takes back only the unused days of that same order. Migration `20261230000000_admin_billing`: the old plans keep their prices, `FAMILY` is hidden, subscriptions are untouched (tried on a local copy of the old schema with two trials).
- **Blocks.** By phone, email or IP. A block with an end date signs the person out and lets them back in when it ends; without one it suspends the account.
- **Web.** New overview order and account cards, bank picker that moves to the balance, one style for signed amounts, stocks marked "coming soon" (`STOCKS_ENABLED`). The free trial button had been lost in the new subscription page and is back. A rejected request now shows at the top, and only while it is the newest.
- **App.** The same subscription flow (hidden with `--dart-define=MANUAL_BILLING=false`, which a store build needs), gift codes, offers, stocks "coming soon", notifications that open their page, sign-up source, balance focus in setup, the new home order, the darker green on headers and buttons, one style for signed amounts.
- **Found by tests before release.** A profile saved by 0.1.13 has no plan name, so the updated app could not have opened without a connection. Fixed and covered.
- **Found by using it on the emulator.** An approved plan kept showing as free until a restart; the payment number could not be copied; a suspended person saw "try again" and stayed inside, with no reason. Now the app and the web pick the plan up by themselves, the number has a copy button, and a suspended person is signed out at once and told why (`/auth/refresh` answers `ACCOUNT_SUSPENDED` instead of a plain 401). Also: a single account card sat in the middle of the row, and the status icons were dark on the green "ready" page.
- **wiqa** 0.2.0 to 0.6.1: real visitor address behind the proxy and a sign-in limit are on; still in monitor mode.
- **Independent review.** A last read-only Codex review found three things, all fixed with tests: when a web session ended by itself, the loaded data stayed in the page for the next person signing in on the same tab (this was also in 0.1.13); a suspension between a token refresh and its retry was missed; the app's open subscription page did not look for the admin's answer (it now checks every 30 s while a request waits).
- **Verification.** On the final code, one full run each: server 765 tests, web 375 component tests, Playwright 96 of 96 at 390 / 768 / 1440, Flutter 715 tests, analyzer, type checks and lint clean. Suspension was also tried by hand in the browser (reload and mid-page) and on the emulator.
- **Not checked.** A real phone, iOS, real payments, messages by email (SMTP is not configured).

## 2026-12-29 · Claude · Release 0.1.13, offline work merged

Owner go-ahead: `feat/offline-sync` merged into `main` and released (server, web, Android 0.1.13+13). No migration in it. The stock feed stays off.

## 2026-12-29 · Claude · The app works without a connection, daily prices, full review (branch `feat/offline-sync`)

Owner request: record without a connection and upload alone when it returns; review the whole program, logic and UI/UX; prices that update daily without typing them; ask Codex about decisions. Not merged and not released.

- **Offline.** New expenses, income and transfers are kept on the phone per account, shown on their own page and uploaded once with a stable id. Retries start after 5 s and stay at 20 s. A refused transaction shows the reason with edit, try again and delete. The main lists are loaded ahead and saved, so they open without a connection. Changing accounts, budgets, goals or debts still needs a connection, and so does editing a recorded transaction.
- **Prices.** Gold and crypto were already automatic. A daily Egyptian Exchange feed (EODHD) is written but stays off until `EODHD_API_KEY` is set; it was never called with a real key. Funds and certificates have no licensed automatic source, so they stay manual. `prices:refresh` exits with 1 when a feed fails.
- **Regression found and fixed.** The translation work on this branch (`7afe1ba`) had inverted a check in the web pay dialog, so no recurring payment could be paid there. `main` and production never had it. It was missed by the component tests and two reviews, and caught by Playwright. `PayDialog.test.tsx` now covers it; it fails on the old code.
- **Review fixes.** Complete English in the web and the app, readable greys and ambers, text order when Arabic and English share a line, minus signs and dates in Arabic order, large text sizes, Arabic digits in number fields, camera permission asked once, investment cost and a note when prices are missing, narrow layouts, statement import wording. Signed amounts in the approved design ("− 51 ج.م") keep their spaced sign.
- **Playwright.** Three tests expected texts that were changed on purpose (`خلصان`, `عمليتين`) or matched the new show-password button; they were updated.
- **Verification.** Server: 710 tests, type check and lint clean. Web: 341 component tests, type check and lint clean; Playwright 66 of 66 at 390 / 768 / 1440. Flutter: 692 tests, analyzer clean; changed goldens were looked at first. Android emulator with a local server: offline record, force stop, app update, upload once (four timed runs: 19, 9, 20 and 23 s), refusal with edit / retry / delete, sign-out warning, language switch, CSV statement import, statement image dialog.
- **Not checked.** A real phone, iOS, WhatsApp installed, PDF and Excel statements, AI capture (no key on the local server), Google sign-in, a live EODHD call. White text on the brand green is 1.93 to 3.19:1, below 4.5:1; the owner has to decide.

## 2026-12-29 · Claude · Production reset for launch

Owner request, confirmed before running: deployed the server and web, then deleted the four old production accounts with all their data and created two new admin accounts. The waitlist was kept. A database backup was taken right before (`~/backups/naseh-before-reset-2026-12-29-0401.dump` on the server). The admins have random temporary passwords in a private file on the server, to be changed after the first sign-in. No listening port changed; ufw is on, and direct requests from outside to ports 4010 and 4016 got no answer.

## 2026-12-29 · Claude · Waitlist for the ads, sign-in with phone and email, sidebar, SEO, app 0.1.12

Owner request: the 21-item waitlist list except the new domain, the daily backup and the share image; sign-in and sign-up with phone, email and password; quick sign-in hidden until it is set up; everything from the account menu in the sidebar with sign-out beside the name; contact email `getnaseh@gmail.com`; full page metadata and a sitemap.

- **Waitlist.** Name, Egyptian mobile (010/011/012/015), email and one of the 27 governorates are required. The same number or the same email returns the first position with `alreadyJoined`. Positions are stored and assigned under an advisory lock. The first 500 are founding members; the offer above the form disappears when they are gone. A hidden field and the rate limit stop simple bots. A confirmation email is sent when SMTP is configured.
- **Campaigns.** `utm_source`, `utm_medium`, `utm_campaign` and `utm_content` are kept in the browser for 30 days and saved with the entry. Visits are counted per day, source and campaign with no visitor identity. The admin page shows visits and sign-ups per campaign, the new columns, CSV export of all of it and a delete action (audited without personal data).
- **Pixels.** Meta and TikTok load on the public pages only, only when `VITE_META_PIXEL_ID` / `VITE_TIKTOK_PIXEL_ID` is set and the visitor agrees. The privacy page gains a section when one is set.
- **Sign-in.** Phone or email with a password; a new account needs all three. The typed email is unconfirmed (`User.emailVerifiedAt`): Google or an email code for that address does not open the account, and whoever proves the address can take it. Google shows only when the server and the build both have client IDs; Apple is hidden because the server has no support for it.
- **Web.** The account menu is gone: its links are a sidebar group and sign-out sits beside the name. The invented reviews and stars are removed. Every mention of recording from bank messages says Android.
- **SEO.** Title, description, canonical link, Open Graph and JSON-LD per public page, written into the prerendered HTML (now also `/waitlist`), plus `sitemap.xml` and `robots.txt`. Private pages are `noindex`. The share image is the app icon for now.
- **App 0.1.12+12.** The same waitlist and sign-in rules. Apps up to 0.1.11 cannot join the waitlist after this server release because they do not send a governorate.
- **Migration** `20261229000000_waitlist_sources`: adds columns and `VisitCount`, numbers existing entries by date. Existing user emails are marked confirmed, since all came from a code or Google.
- **Review fixes.** Two read-only Codex reviews. Fixed: the English picked on the landing page now carries to the waitlist (`?lang=en`), and the sign-in forms follow the server's length limits. Pixel setup now says to keep Automatic Advanced Matching off. Kept on purpose: an account with an unconfirmed email blocks Google sign-in for that address rather than opening a second account, a deleted last place can be given again, and CSV phone numbers stay as plain `+20...`. After these fixes: 312 web tests and 71 affected Flutter tests passed; Playwright was not run again.
- **Verification.** Server: 706 tests ran, 705 passed; the failing one gave an account an unconfirmed email in its setup, was corrected, and its file then passed (8). Web: 311 component tests, type check and lint clean. Playwright, 66 tests at 390 / 768 / 1440: 63 passed; the other three were one new sidebar test expecting the wrong page after sign-out, corrected and passed at all three sizes. Flutter: analyzer clean, 625 tests passed. Not checked: real phones and in-app browsers, real confirmation emails (SMTP is not configured), pixels (no IDs yet) and Google sign-in (no client IDs).

## 2026-12-29 · Claude · Sign-in stays open in waitlist mode, app 0.1.11

Owner request: with waitlist mode on, people with an account sign in as usual; only creating an account goes to the waitlist. This replaces the 2026-12-23 decision to hide sign-in. The owner also sent a 21-item list for the waitlist before the first video; it was reviewed against the code and nothing in it was changed.

- **Web.** `/signin` no longer redirects to `/waitlist`. In waitlist mode it hides "new account" and links to the waitlist. `/waitlist` links back to sign-in, and the landing nav (and its phone menu) shows "دخول" again. `?existing=1` is no longer needed; old links still work.
- **App.** The number-and-password form hides "new account" in waitlist mode and offers the waitlist instead. Version 0.1.11+11.
- **Server.** Unchanged: it already refuses new accounts with `WAITLIST_ONLY` on every sign-up path.
- **Verification.** Web tsc, ESLint, Vitest 83 files / 272 tests; Playwright landing and onboarding 15/15 at 390/768/1440; screenshots reviewed. Flutter analyze clean and the full suite 623 passed. Not tried on a real phone.

## 2026-12-23 · Claude · Android release 0.1.10

The v0.1.9 Android release and the last two CI runs failed in `:camera_android_camerax:lintVitalAnalyzeRelease`: AGP's release lint crashes (`NoSuchMethodError` in `JavaDocParser`) on the plugin's `AnalyzerProxyApi.java`. No APK was published for 0.1.9.

- `camera_android_camerax` joins `firebase_core` and `image_picker_android` in the list of plugins whose `lintVital*` tasks are skipped (`mobile/android/build.gradle.kts`). The app's own release lint stays on.
- Version 0.1.10+10, tagged `v0.1.10` so the release workflow builds and publishes the APK.
- Production checked: server at `fcd2319`, `naseh-api`, `naseh-web-push` and `naseh-telegram-daily` online, the cron apps run on schedule, `/` and `/waitlist` answer 200, the API answers `{"waitlist":true}` and the plans list.

## 2026-12-23 · Claude · Waitlist page and landing pricing

Owner request: the waitlist looked poor; give it its own page, hide every way to sign in while waitlist mode is on, and give the landing pricing a better look with real details.

- **Waitlist page** at `/waitlist` (`WaitlistRoute`): the sign-in layout with the brand panel, a "opening soon" badge, three benefits, the form in a card and the bank-password note. When waitlist mode is off it redirects to `/signin`. `/signin` redirects to `/waitlist` in waitlist mode; `/signin?existing=1` stays as an unlinked way in for the team.
- **Landing in waitlist mode.** Every call to action links to `/waitlist`; the "Sign in" button and the footer "Naseh for web" link are hidden; the inline waitlist section is removed.
- **Pricing** (`LandingPlans.tsx`, `landing-plans.css`). Monthly/yearly toggle with the saving, Free and Premium cards with full feature lists (AI items shown as not included on Free), a 7-day trial note and a footnote. Premium prices are read from `GET /v1/plans` after mount (79 EGP a month, 599 a year today), so the admin's prices are what visitors see.
- **Verification.** Web tsc, ESLint, Vitest 83 files / 271 tests; Playwright landing and onboarding 15/15 at 390/768/1440; screenshots of the waitlist page and pricing reviewed.

## 2026-12-23 · Claude · Automatic gold and crypto prices, setup header

Owner request: fetch gold, certificate and stock prices automatically instead of typing them, and keep the Naseh logo and name on the right on the sign-in, sign-up and code pages.

- **Price feeds** (`server/src/modules/prices/feeds.ts`). Gold 24 karat per gram = world ounce price in dollars (gold-api.com) ÷ 31.1035 × the dollar rate (open.er-api.com); 21, 18 and the pound are derived as before. Crypto from CoinGecko in pounds for 16 common coins. All three are free and keyless, so no secret is added. Responses are validated with Zod and a failing feed never blocks the other.
- **Schedule.** `npm run prices:refresh -w @naseh/server` runs both feeds through `priceUpdates.refresh()` (recording plus price alerts). pm2 app `naseh-price-refresh` runs it every 30 minutes. A price typed in the admin console still works and is replaced by the next fetch.
- **Not automated.** Egyptian stocks: no free, current feed was found (the Yahoo EGX chart was months old and egx.com.eg refuses scripts), so they stay manual. Certificates have no market price; their value already comes from the principal and the rate schedule.
- **Logo.** The sign-in page, the Figma frames and the app already put the lockup on the right. The setup page after sign-up used `justify-end`, which put the logo on the left in RTL; it is now `justify-between`.
- **Verification.** `feeds.test.ts` 5 tests; price module tests 33/33; server tsc and ESLint clean; web tsc clean and auth Vitest 6/6.

## 2026-12-23 · Claude + Codex · Web sidebar redesign, mobile pickers and camera, Ask Naseh memory

Owner request: restore the landing page, redesign every web page in Figma with a sidebar, fix the mobile dropdowns, open the receipt camera in the app, start new pages at the top, show chart values only while touching, keep Ask Naseh on money and the app, make it remember the open chat, and use the Gemini key.

- **Landing.** Restored to the version before the polish commit (`aef9ca8`): hero images, step examples, CTA phone. The waitlist button and section and the two-plan pricing (everything free, AI in Premium) were re-added on top.
- **Ask Naseh.** The instructions limit it to money and the app, refuse other topics in one sentence, ignore role-change attempts and never name the model or provider. Web and mobile send the open conversation as `history` (up to 50 turns); the server keeps the newest turns within 24,000 characters and falls back to the six saved turns when no history is sent. Consent copy says "the AI provider". `GEMINI_API_KEY` set in the ignored `server/.env` locally and on the server (backup taken first); the key was checked against the model list.
- **Figma.** Page "05 · Web v2 · Sidebar": sidebar, rail and top bar components, 41 icons, and screens for home, transactions, add transaction and its compact picker, Ask Naseh, accounts, budgets, settings, sign in and code, waitlist and its success state, tablet 1024 and phone 390 with the drawer. The owner kept the current sign-in brand panel (phone art); the frame is marked so.
- **Web (Codex, then fixes).** Right-hand sidebar at 1280+, remembered collapse to a 76px rail, icon rail at 768–1279, drawer under 768 with the bottom bar kept. The page title is the top bar's h1. Home, transactions (day-grouped table from 768), Ask Naseh, accounts, budgets, goals, settings, sign-in form side and the waitlist page follow the design; dialogs become bottom sheets on phones. Charts show the readout only while the pointer or finger is on them. Fixed after the Playwright run: the table crashed with "Invalid time value" (it passed an ISO time to a date-key formatter; it now groups by Cairo day), the sidebar account menu opened below the screen (it now opens upward), sidebar clipping, phone overflow from the hero pills and the net-worth bleed, and the accounts "+" overlap. Specs follow the new labels and open the drawer on phones.
- **Mobile (Codex).** `NasehSelectField` replaces every dropdown: content-height sheet (max 60%), check on the selected row, search above 8 items. `ReceiptCameraScreen` (package `camera`, `CAMERA` permission) opens straight to the camera with gallery, flash and close, and handles denied permission and app pause. Tabs open at the top (the indexed shell kept old offsets). Home and daily charts show values only while touched.
- **Verification.** Server assistant tests 7/7; web TypeScript, ESLint and 269 Vitest tests; Playwright at 390/768/1440 (final run recorded below); Flutter analyze clean, full Flutter suite 622 passed with 18 regenerated goldens. Camera and permissions were not tried on a real phone.

## 2026-12-23 · Claude · Ask Naseh quality, Groq-only voice, emulator pass

Owner request: finish everything, check the logic and the copy, and leave a report.

- **Sign-in.** `optionalAuthenticate` now treats a stale or invalid token on a public route as anonymous (only `UNAUTHENTICATED`; a suspended account still fails). A phone that kept an old session got `VALIDATION_FAILED` on «ابعتلي كود». Test in `auth.test.ts`.
- **Ask Naseh replies.** The model used to get raw piastres, ISO dates and status codes, and answered in formal Arabic. It now gets `providerSummary` (`assistant-summary.ts`): amounts in pounds, daily amounts rounded down to whole pounds, the period as inclusive local dates, the status in words, the top categories with shares and the previous period's spending. The instructions ask for short Egyptian Arabic with an Arabic word list, and for proposals to be described as prepared and waiting for confirmation. Groq now uses a strict JSON schema shared with Gemini (`replyJsonSchema`). The local day (`today`) is sent beside `now`. A bare `YYYY-MM-DD` `occurredAt` is accepted and becomes now (today) or that day's noon in Cairo (`proposalTime`). Provider and reply failures are logged with the provider and the error text only, never the question.
- **Voice and receipts with Groq only.** Without Gemini, voice now suggests the amount, category and date through the Groq chat model (`groq-suggest.ts`, same prompt and parser as Gemini). `GROQ_VISION_MODEL` defaults to `qwen/qwen3.8-27b`, which reads receipts on Groq; checked on a sample receipt.
- **Free plan on mobile.** A free user who taps send in Ask Naseh sees the Premium offer instead of the consent dialog. The consent text names Groq or Gemini.
- **Display.** Mobile transaction subtitles isolate each part, so «CIB» no longer joins the Arabic next to it. The totals' net sign sits on the right like the rows. The daily allowance shows whole pounds on the home card and in budgets on mobile and web (`formatWholeAmount`/`formatWholeMoney`). The web sign-in and waitlist brand panel keep the light card palette in dark mode (`.theme-light`).
- **Reliability.** The provider chain tries a provider once more only when the request never connected (`fetch failed`), then moves to the next provider. A question that ends without a usable reply is removed, so it no longer uses the monthly quota. Replies are plain text with no emojis or markdown. The mobile consent dialog shows the daily allowance in whole pounds.
- **Web pass (Codex batches 4 and 5).** Landing fixes rechecked at 390 and 1440 in both themes; 228 signed-in route visits and the admin pages showed no overflow. English labels on Premium, Accounts, Budgets and Cards were translated, and batch 5 translated the main signed-in and admin pages (dates, currency, built-in categories, plan, commitments, debts, logo).
- **Deploy and release.** Production backed up (`~/backups/naseh-2026-12-23-0347.dump`), pulled to 0.1.8, migrations applied, server and web rebuilt, only the `naseh-*` pm2 apps restarted, no ports opened. `GROQ_API_KEY` added to the server `.env` without printing it (Groq reachable from the server), then `WAITLIST_MODE=true`; `/v1/public/launch` returns `{"waitlist":true}`. Tag `v0.1.8` pushed for the Android release. CI flagged `tokens.g.dart` as formatted by hand; it is restored to the generator output.
- **Verification.** Ask Naseh checked end to end against a local API with Groq and on the emulator: analysis, how much I can spend today, and «سجل 120 جنيه أكل» (proposal with a real account and category). Server: tsc, ESLint, 69 files / 684 tests. Mobile: analyze, format check, 614 tests. Web: tsc, ESLint, 265 tests, Playwright 54/54 at 390 / 768 / 1440 (four journeys updated to the free policy: goals and assets have no free limit, a free user gets the Premium offer in Ask Naseh, and the read settings dialog no longer holds the bank SMS switch). English mode still shows Arabic in some dialogs, detail pages and validation messages; main pages are translated.

## 2026-12-22 · Codex · Web visual audit batch 2

- Replaced the landing hero bitmap with responsive HTML/CSS phone and floating cards, aligned landing spacing and two-card free/AI pricing with the Figma exports, repaired the landing logo theme colours, and added dark landing styles and English copy for the new visual.
- Moved the home daily-flow readout into a clamped overlay on the chart. Updated Premium to show the server-returned prices while describing only AI benefits; translated its plan and payment labels. Improved dark form-control and segmented-control contrast.
- Captured 246 Playwright screenshots at 390, 768 and 1440 across light/dark and Arabic/English in the requested scratchpad directory. Authenticated screenshots use a fresh account and therefore mainly cover empty states. No horizontal overflow was observed in the public route pass.
- Web TypeScript, ESLint and 265 component tests passed. The six landing Playwright scenarios passed against a separately started Vite server. The local API on port 4100 returned 404 for waitlist POST, so the landing E2E scenario checks the form and routes while the component test covers submission success.

## 2026-12-22 · Codex · Free policy, Ask Naseh and health bar

- Updated integration expectations for unlimited free non-AI features. Budget, goal, sender and history quota tests now apply explicit temporary plan limits and restore the free plan after each test.
- Ask Naseh checks the plan before provider availability. Web and mobile show the sent question immediately and display a Premium link for `PLAN_LIMIT_REACHED`; generic provider errors remain separate. Added focused server, web and mobile coverage.
- Fixed server and web lint findings, aligned the family member limit API type with its nullable server schema, and replaced the low-contrast health bar segment with solid palette colours. Removed the stray server Vitest config.
- Verification: server TypeScript and ESLint pass; web TypeScript and ESLint pass; focused Ask Naseh web tests pass. Server integration and Flutter suites remain for the coordinator, as required by the batch brief. Plan screen goldens need regeneration and visual review.

## 2026-12-22 · Claude · Waitlist mode

Owner request: launch with a waiting list; one `.env` variable decides whether visitors see it or the normal app.

- **Server** (migration `20261222000600_waitlist`). `WAITLIST_MODE` (boolean, default false; `.env.example` documented). `WaitlistEntry` (name, phone normalised with `normalizeMobile`, optional email, `source` web|mobile, unique phone). `GET /v1/public/launch` → `{waitlist}`; `POST /v1/waitlist {name, phone, email?, source}` → 201 `{position}` (position = entries joined at or before this one; same phone again returns the same position and keeps the first name; 10 requests per 10 minutes per IP in production); `GET /v1/admin/waitlist?page&pageSize` (admin, newest first, `meta.total`). New error code `WAITLIST_ONLY` (403, Arabic message) is thrown in waitlist mode by OTP request, OTP verify, password register, email request/verify and Google sign-in whenever they would create a new user; existing users, the admin and the demo account sign in as before. Module `modules/waitlist/`.
- **Web.** `features/waitlist/`: `useWaitlistMode`, `WaitlistForm` (name, mobile, optional email, success state with position), `WaitlistPage`, `SignInEntry` (the `/signin` route shows the waitlist in waitlist mode unless `?existing=1`, reached from «عندك حساب؟ ادخل»). Landing: nav, hero, plans and closing CTAs become «انضم لقايمة الانتظار» and a `#waitlist` section holds the form; the landing reads the status after mount through a small hook so the prerendered page is unchanged and the form chunk loads lazily. Admin page `/admin/waitlist` with count, table and CSV export (formula-safe cells), new nav item. Arabic and English copy added.
- **Mobile.** `features/waitlist/` (repository, `waitlistModeProvider`, `WaitlistScreen`, `WaitlistJoined`); route `/waitlist` allowed signed out. The login screen offers «انضم لقايمة الانتظار» when the server says waitlist; a `WAITLIST_ONLY` answer to «ابعتلي كود» opens the waitlist screen with the number filled in (`PhoneSignInController.onWaitlistOnly`). A failed launch check means no button.
- **Tests.** Server `test/waitlist.test.ts` (11) plus all auth and admin suites (60). Web: landing (both states, English form), `WaitlistForm`, `SignInEntry`, admin page and CSV; Playwright `landing.spec.ts` waitlist check at 390 / 768 / 1440. Flutter `test/features/waitlist_test.dart` (11) and goldens `design_waitlist{,_dark}`, `design_waitlist_joined{,_dark}`.
- **Owner test.** See «قايمة الانتظار» in `MASTER-TESTING.md`: set `WAITLIST_MODE=true` in `server/.env`, restart the API, check web and mobile; set it to `false` and restart to open the app.

## 2026-12-22 · Codex · Device pass follow-up

- Setup now saves the current step and entered values per user and checks existing accounts before creating them again. The selected account balance has a larger focus area. The SMS setup copy and dark illustration contrast were corrected.
- Bank SMS first sync reads 30 days; pre-consent messages remain pending on the server. Android can suggest bank sender IDs and counts without exposing message bodies. Manual sync shows progress and a result snackbar. The free-plan sender limit remains one with softer wording. Queue IDs are acknowledged once after server acceptance.
- The record sheet shows immediately with skeletons while accounts and categories load; recorder stop failures release resources and close the modal. Tour targets and button semantics were corrected. Transaction writes refresh the daily-review provider; the server streak now counts consecutive days with a recorded transaction or completed review.
- Tests added or updated for setup account matching, immediate record sheet loading, SMS lookback and queue acknowledgement, tour targets, and today’s streak. Server TypeScript and ESLint pass. The daily-review integration test could not start because embedded-postgres fails with `uv_os_get_passwd ENOMEM`; Dart/Flutter are unavailable in this sandbox. The coordinator needs to run mobile analysis and tests, server integration tests, Android verification, and tour goldens.

## 2026-12-22 · Codex · Bank SMS and media defect fixes

- Same-amount SMS notices now merge only with balance-confirmation evidence; plain debits remain separate. Media amounts accept two-digit decimal commas and reject malformed separators.
- Android keeps queued SMS bodies in no-backup storage, peeks until server acceptance, and acknowledges by queue ID. Inbox reads include the cursor timestamp and Dart remembers SMS IDs at that boundary. Sender changes reconfigure the receiver; sign-out disables it and clears the queue and user cursor. Recorder stop failures release the recorder and close the sheet with an error.
- Regression tests added for these flows. Server TypeScript and Dart analysis pass; media unit tests pass (17). Full server suite is blocked by embedded-postgres `uv_os_get_passwd ENOMEM`; Flutter test runner is blocked from writing the SDK lockfile in this sandbox.

## 2026-12-22 · Claude · Bank messages recorded automatically

Owner request: stop approving bank messages one by one; ADIB sends two messages for one transfer.

- **Server** (migration `20261222000500_sms_auto_record`). `User.smsAutoRecordAt` (consent time, null = off), `BankSender` (registered sender, normalised address, `defaultAccountId`, plan limit `bankSenders`), `SmsMessage` (only a SHA-256 of sender + time + text, for idempotency), `CaptureCandidate.balanceAfter` / `counterparty`. Endpoints: `GET /capture/sms/settings`, `PUT /capture/sms/auto-record {enabled}`, `POST /capture/sms/senders {sender, defaultAccountId?}`, `PATCH|DELETE /capture/sms/senders/:id`, `POST /capture/sms/sync {messages:[{sender,text,receivedAt}]}` (max 200) → `{recorded, pending, duplicates, ignored, pendingTotal}`. Clear messages received after consent from a sender with an active account are recorded straight away (category «أخرى», title = counterparty or sender) and the candidate is CONFIRMED; others stay PENDING. Same type + amount + currency within `SAME_TRANSACTION_WINDOW` (30 min) and same sender or account merges into the earlier candidate (or a manual transaction in that account) and fills in balance/counterparty. Parser: balance labels (رصيدك، الرصيد المتاح، رصيد حسابك، Avl Bal, available balance, balance) no longer make a message AMBIGUOUS; preview returns `balanceAfter` and `counterparty`; more Arabic credit/debit wording and InstaPay.
- **Mobile.** Android `RECEIVE_SMS` + `BankSmsReceiver` keeps messages from registered senders in an app-private queue while the app is closed; `BankSmsSync.kt` reads the inbox per sender since a cursor (max 200). `SmsAutoSync` runs on start, sign-in and resume, sends inbox + queue, advances per-sender cursors only after the server accepts, and shows «اتسجلت N عمليات من رسايل البنك». No background upload (tokens live in Flutter secure storage; no WorkManager). Settings «سجّل العمليات من رسايل البنك تلقائيًا» page and the setup SMS step carry the consent toggle (exact explanation of what is sent and kept), banks + account picker, «اقرا رسايل البنك دلوقتي», and `SmsPermissionHelp` when Android refuses. Manual scan unchanged.
- **Web.** Privacy page section on bank-message recording (AR/EN). Capture settings show the real state; it can be turned off on the web, on only from Android.
- **Verification.** Server `test/sms.test.ts`, `test/sms-sync.test.ts`, `test/capture.test.ts` (33 passed), typecheck + lint; OpenAPI and web types regenerated. Web `SmsAutoRecordSetting.test.tsx`, capture, i18n and public-info suites (27 passed), typecheck. Flutter `sms_auto_sync_test.dart`, `sms_auto_record_panel_test.dart`, `bank_sms_scan_test.dart`, localization test pass; `flutter analyze` clean; golden `design_f6_settings` regenerated for the new row.
- **Owner test.** On Android: Settings → «سجّل العمليات من رسايل البنك تلقائيًا» → add the ADIB sender name exactly as shown, pick the bank account, turn the switch on and accept. Receive a transfer: on next open one transaction appears with the balance from the second message, not two.

## 2026-12-22 · Claude · Full app tour

- **Tour.** `core/tour/` now walks the whole app in 21 steps: welcome, net summary and chart, hero tabs, accounts, «تقدر تصرف النهارده», notifications, record «+», what the record sheet holds (centred card), transactions search and filters, plan health, income split, goals/budgets/obligations shortcuts, debts/investments/net worth (centred), Ask Naseh input, settings (passcode, bank-message capture, export, appearance, replay) and a closing «يلّا نبدأ» card. The shell switches tabs and pushes/pops settings itself (`HomeShell._showStep`); `TourStep.screen` says where a step lives, `TourLayer`/`TourScope` host the overlay in the shell or on the settings page.
- **Behaviour.** Next, Back (also the system back button; on step 1 it leaves), «تخطّي», `n / 21` with a progress bar. A missing anchor is retried for ~1.2 s, then the step shows as a centred card. Reduced motion respected; colours come from the palette (scrim and spotlight ring are dark in both themes).
- **Trigger.** First arrival at the home shell after setup, once (`naseh.appTourSeen.v2`; the old 5-step key is ignored, so existing users see the new tour once). Settings «جولة في التطبيق» replays it from step 1 via `context.go('/')` + `start()`.
- **Tests.** `test/features/app_tour_test.dart` (12) and goldens `app_tour_{summary,record,record_inside,search,settings_sms}_{light,dark}`; old `app_tour_{light,dark}.png` removed. Transactions has no month switch or multi-select yet, so those are not described.

## 2026-12-22 · Claude · Production update, full walkthrough and dark-mode fixes

- **Production.** Backup at `/home/deploy/backups/naseh-2026-12-22-1524.dump`, then pull to `393b65f`, `npm ci`, server build, 4 migrations (`20261222000100`–`400`), restart `naseh-api`, start `naseh-holdings-settle`, `pm2 save`, web swapped from a staging build. Health and web return 200.
- **Walkthrough.** Mobile app (Flutter web build against a local API) through intro, sign-in, setup and PIN; web app through every user route and every admin page. All pages load with data; record, income, totals and net worth agree.
- **Fixes.** Setup «فلوسك فين؟» drew bank names and balances in fixed `ink900` on the dark surface. Swept all fixed dark colours: text on themed surfaces now uses the palette, dark hero cards use the new `NasehPalette.deep`, selected chips use `ink`/`onInk`. Removed a ✓ glyph the font lacks from onboarding slide 1. `DeviceBiometrics` also treats `MissingPluginException` as unavailable so PIN setup never hangs.
- **Docs.** `docs/FULL-JOURNEY.md` is the owner's ordered route through every screen and menu (mobile, web, admin), linked from `MASTER-TESTING.md`.
- **Verification.** `flutter analyze` clean, format check clean, `flutter test` 565 passed; new golden `design_a9_accounts_dark.png` checked by eye.

## 2026-12-22 · Claude · Mobile investments, quick account add and app tour

Owner voice notes #8, #9, #23, #28, #32, #35, #39, #40, #41 (mobile part). Release `v0.1.5` (draft, signed APK + AAB) was built from `27eff6a`, before this batch.

- **Investments.** `finance/data/holding_terms.dart` adds `DAILY` payouts, `YieldHandling` (PAYOUT, COMPOUND, MANUAL), `ValueSource` (incl. RATE) and `YieldProduct`; `HoldingKind.yieldProduct`; unknown server values never crash parsing. `investment_type_models.dart` + `WealthRepository.investmentTypes()` read the admin catalogue. Add-asset step 1 is the catalogue grouped by kind (gold, stocks, funds such as EGX30, certificates, platform yield products, …) with an «another type» entry per group; step 2 shows only that kind's fields. Yield-bearing kinds get a chooser «يتصرف في حساب» / «يتضاف على الاستثمار» / «أسجله بنفسي» with a receiving-account picker; `yield_rules.dart` mirrors the server's allowed combinations. Holding detail and list show the next payout only from server figures. Yield products list under «استثمارات أخرى».
- **Accounts and setup.** `account_sheet.dart` opens with type, name and balance only; other fields sit under «تفاصيل أكتر» (open when editing an account that has them). Wallets can pick «مربوط بحساب» (`linkedAccountId`); edits of other kinds never send the field, so a link set on the web survives. SMS permission denial shows `sms_permission_help.dart` with the «السماح بالإعدادات المقيدة» steps and a button that opens app settings (new `openAppSettings` on the `app.naseh/capture` channel in `MainActivity.kt`). Drafts screen explains what a draft is and has an empty state. Budgets and debts tips now open Ask Naseh instead of the soon page. Dialog titles centred in drafts, SMS scan, payment methods, adjust balance and salary day.
- **App tour.** `core/tour/` (step type, controller, overlay with cut-out, dots, «التالي» / «تخطي» / «يلا نبدأ», reduced motion). Five steps over the real home shell (hero, accounts, record, plan, Ask Naseh); a missing target is skipped. Shows once (`naseh.appTourSeen`), replay from Settings «جولة في التطبيق»; the old intro row is now «مقدمة عن ناصح». `PlanTourAnchors.steps` returns the shared `TourStep`.
- **Shared.** `NasehDropdown` hint uses `palette.subtle` (was unreadable in dark mode). English map entries appended for all new strings; `naseh_localizations.dart` formatted (CI format check failed on it after `0ae46bc`).
- **Verification.** `flutter analyze`: no issues. `dart format --set-exit-if-changed` over non-generated files: clean. `flutter test`: 562 passed. New tests: `test/features/wealth/{investment_models,add_investment_flow}_test.dart`, `test/features/accounts/account_sheet_test.dart`, `test/features/offline/drafts_help_test.dart`, `test/features/app_tour_test.dart`; new goldens for investment types, yield form/detail, account sheet and tour (light + dark); regenerated goldens changed on purpose (add-asset kinds, certificate form/detail, account sheet, adjust balance, budgets, debts, F6 settings). Not run on a device; `openAppSettings` untested on Android hardware.
- **Owner checks.** Add a Thndr-style daily product paid to an account and a certificate paid at maturity; confirm the chooser hides «يتضاف على الاستثمار» for maturity payouts. Add a bank account with only name and balance. Deny SMS on a sideloaded APK and follow the help. Finish setup and walk the tour; replay it from Settings. Link a wallet to a bank account, then edit the bank account and confirm the wallet stays linked.

## 2026-12-22 · Claude · Plan page redesign

Owner voice notes #6, #22, #31, #32, #37 (plan page and settings were hard to follow).

- **Server** (migration `20261222000200_plan_buckets_investment_split`). `PlanSettings` gains `customInvestmentsPercent`, `customDebtsPercent` and `investmentSplit` (JSON list of `{kind, percent}`); the custom allocation CHECK now covers five parts (needs, wants, savings, investing, debts; any may be 0, sum 100). New `server/src/modules/plan/allocation.ts` holds the bucket list, investment kinds, split validation (unique kinds, 0–100, sum 100) and largest-remainder sharing of piastres. `GET /plan` adds `strategies[].amounts`, `investment.{source, split[{kind, percent, amount}]}` (investing money = investing bucket when set, otherwise the savings share), `settings.investmentSplit`, `emergency.spendingMonths`, and INVESTMENTS / DEBTS buckets when > 0 (progress from BUY trades and payments on borrowed debts). Blank income/bill titles come back as `null` instead of empty strings. New `POST /plan/preview` returns bucket and investment amounts for a draft split without saving. `PATCH /plan` accepts `investmentSplit` (null clears). OpenAPI and web types regenerated; web `plan-text.ts` has labels for the two new buckets.
- **Mobile.** Plan page: first-visit explainer card (`naseh.planIntroSeen` in the secure store) and a help button opening a guide sheet; `PlanTourAnchors` keys mark the sections for a later app tour. «توزيع دخلك» shows a donut with each part's amount and progress; «غيّر طريقة التوزيع» opens a sheet with 50/30/20, pay-yourself-first (one plain sentence each, mini donut, amounts) and «قسّم بإيدك» (five rows, − / % / +, live amounts from `/plan/preview`, inline total: short / over / done, one-tap fill). «فلوس الاستثمار» card and sheet split the investing money across gold, funds, certificates and more with server amounts. Emergency card shows the suggested target and its basis in one line and a months stepper (PATCH). «الشهر ده بالترتيب» has an explanation line, clear labels with fallbacks for blank titles, a note per row and a status pill. The settings sheet keeps only expected income and emergency months, so it never overwrites a custom split. English strings added.
- **Verify.** `npx vitest run test/plan.test.ts test/money-goals-plan.test.ts test/finance-feedback.test.ts` (48 passed); server/web typecheck clean in plan files (remaining errors are in holdings, another stream); `flutter analyze` clean; `flutter test test/features/plan_redesign_test.dart test/features/goals_plan_test.dart test/features/mobile_feedback_test.dart test/goldens/design_plan_redesign_golden_test.dart test/goldens/design_plan_golden_test.dart` (40 passed). New goldens `design_x_plan_{redesign,intro,split_sheet,split_custom,investment_sheet}` light and `_dark`; `design_c3_plan`, `design_x_plan_{full,empty,settings}` and `design_x_health_explainer` regenerated.
- **Owner test.** Open «الخطة»: the explainer shows once. Tap «غيّر طريقة التوزيع», pick «قسّم بإيدك», set wants 20 and debts 5: the total says 5% left; tap «حطهم في الادخار», save; the page shows five parts. Tap «قسّم الاستثمار», set gold 40 / funds 30, fill the rest, save. In the emergency card press + and check the target grows.
- **Left.** Web plan page does not yet edit five parts or the investment split; `design_x_home_safe*` and `recurring_detail` goldens fail from home/recurring changes in other streams.

## 2026-12-22 · Claude · Investments and admin types

- **Interest on certificates, deposits and platform yield products** (migration `20261222000300`). New holding kind `YIELD_PRODUCT` (Thndr-style cash or gold yield, daily or monthly rate, no end date), `platform` on every holding, and `yieldHandling`: `MANUAL` (the owner records interest, the old behaviour and still the default for certificates), `PAYOUT` (the server pays each period into `payoutAccountId`) or `COMPOUND` (each period is added to the holding so the next earns on it). Answer to "does 10% on 1000 pay 100 or add to the certificate": both, the owner chooses; with `PAYOUT` and `ANNUAL` 100.00 reaches the account at maturity and the certificate stays 1000.00, with `COMPOUND` it grows.
- Math is in `server/src/modules/holdings/yield-schedule.ts`, integer piastres: a full monthly/quarterly/semi-annual/annual period earns balance x rate x months / 12; a short last period, a maturity-only certificate and a daily period earn balance x rate x days / 365; every division rounds half up once per period. `PAYOUT` earns on the principal, `COMPOUND` on the running balance. Daily products compound only (no daily payouts), monthly products may do either.
- Payouts are recorded as `HoldingYield` CASH rows with `scheduledFor`, unique per holding and due date, so repeats and races cannot pay twice. They are collected lazily on holdings, account, account-detail and net-worth reads, and by `npm run holdings:settle -w server` (run it daily like `networth:snapshot`). Only dates after payout was switched on are paid, never backfilled. A voided scheduled payout stays as a zero row so it is not recreated (check constraint now allows 0). They move the account balance through the existing yield movement, they are not `Transaction` rows, so they do not show in the transaction list or income reports.
- Redeeming a compounding certificate may return up to its compounded value. `GET /v1/investment-types` and the new admin endpoints carry `defaultAnnualRateBp` and `payoutOptions`. Migration seeds EGX30, EGX70 and money-market fund types and bank certificate and deposit types.
- **Admin investment types**: `GET/POST/PATCH /v1/admin/investment-types` moved into the admin module with audit entries `investmentType.create` and `investmentType.update`. Web page `/admin/investment-types` (list, add, edit, enable/disable) with `InvestmentTypesPage.test.tsx` and `investment-type-form.test.ts`.
- **Admin gets Premium (#3)**: `subscriptions.current` treats role `ADMIN` without a live subscription as `PREMIUM`, status `ACTIVE`, source `ADMIN`, no trial offer. A granted paid plan still wins. All quota and feature checks go through it.
- **Linked accounts (#2)**: `Account.linkedAccountId`. A linked account (InstaPay or a wallet whose money sits in a bank account) is reported with `excludeFromTotal: true` and left out of account totals, net worth and debts. Rules: same user and currency, not itself, target not linked, an account others link to cannot be linked. Unlink with `null`. Payment methods (no balance of their own) already could not double count; separate wallet accounts could.
- Web: holdings labels and the form compile with the new kinds (yield products are created from the app, not the web form).
- Tests: `server/test/investments.test.ts` (17), `holdings/yield-schedule.test.ts` (9), plus holdings, finance-feedback, accounts, net-worth, subscriptions, admin, money-accounts suites (123 passed); server typecheck and lint; web admin, holdings, app and i18n tests (31) with typecheck and lint. OpenAPI and web types regenerated.

## 2026-12-22 · Claude · Dashboard charts and colours

- Server: `GET /dashboard` now returns `net { total, previous }` (income minus spending, in piastres). OpenAPI and web types regenerated. Test added to `server/test/dashboard.test.ts`.
- Web: the home hero opens on «نظرة عامة» showing the net with income and spending chips (tabs: overview, spending, income). New `finance/DailyFlowChart.tsx`: income (green) and spending (red) running totals, time left to right inside the RTL page, hover, touch or arrow keys select a day and show its date, income, spending and net. `StatPanels` gained a net card and the chart; income/spending/net cards carry arrows or trend icons. `Money signed` now turns negatives red. New token `danger-600` (`#C42B31` light, `#FF777D` dark) for text contrast; `npm run tokens` regenerated CSS and Dart.
- Mobile: hero overview shows net plus income/spending pills; chart no longer mirrors in RTL (1 Dec on the left, 19 Dec on the right) and axis labels are forced left to right. New `home/presentation/{flow_summary,daily_flow_card,flow_colors}.dart`: net/income/spending cards with arrows and a two-series tap/drag chart with the day's income, spending and net. `Dashboard.net` parsed with a fallback for older servers. Strings added to `naseh_localizations.dart` (one block after «صافي اليوم»). Other charts (accounts, goals, net worth) still mirror in RTL; not touched.
- Tests: web `DailyFlowChart.test.tsx` (3), home and i18n suites pass; `e2e/finance.spec.ts` updated for the net card and chart but could not run (the web build is currently broken by other in-progress holdings/plan type errors). Flutter `home_flow_test.dart` (5) and goldens `home_flow_{light,dark,negative}.png`; home goldens `design_b1_home`, `home_data`, `home_free` regenerated. `design_x_home_safe*` goldens still need regenerating once the plan code compiles. Web layouts were checked in the browser at 390 and 1440, light and dark; the 768 Playwright shot is pending the build fix.
- Owner re-test: record income 500 and spending 44; the overview should read 456 with 500 and 44 beside it. Hover or tap the chart to see a day.

## 2026-12-22 · Claude · Phone and email password sign-in

- Server: `POST /auth/password/register` creates a phone account from number and password, only while SMS delivery is off (`otp.smsEnabled` false); with SMS on it answers 403 `reason: PHONE_OTP_REQUIRED`. New column `User.phoneVerifiedAt` (migration `20261222000400_phone_verified_at`; existing phone accounts are backfilled as verified, demo accounts are not). Password accounts keep it null; a code sign-up and `link/phone` set it. `GET /auth/providers` gains `phoneSignUp: 'otp' | 'password'` (OpenAPI and web types regenerated).
- Security: sign-up and sign-in share the `SignInLockout` table (sign-up uses a separate `signup:` key so squatting attempts cannot lock the owner out); a taken number answers a generic 409 and counts toward the throttle. When a code later proves a number that only had a password (`phoneVerifiedAt` null), the unproven password is cleared and every session revoked, so a pre-registered squatter cannot keep access; `link/phone` likewise frees a number held by an unverified account. Nothing in the server relies on `phone` being verified yet, so no other usage needed gating.
- Mobile: with `phoneSignUp == 'password'` the login screen and `/phone` show `PhonePasswordForm` (sign in or create, 10+ character password, authenticator prompt). A code sign-up (phone or email) that still needs onboarding starts setup with a skippable «اعمل كلمة سر» step (`passwordOfferProvider`; the 10-minute recent-sign-in rule applies). `SIGN_IN_LOCKED` shows the minutes to wait in Arabic and English. If the server also allows demo codes, a «عندي كود دخول» link keeps the code form reachable.
- Web: `PhonePasswordStep` replaces the code step under the same capability; `SIGN_IN_LOCKED` is mapped in `lib/api/errors.ts`. The optional post-code password on web stays in Settings.
- Tests: `server/test/auth-phone-password.test.ts` plus updated provider tests (51 auth tests); web `PhonePasswordStep.test.tsx` and `errors.test.ts`; mobile `phone_password_test.dart`, `api_exception_test.dart`, login and sign-in flow suites. Server typecheck and lint, web lint, flutter analyze pass. `design_x_phone` and `design_x_code` goldens differ by a text-metrics shift from other in-flight theme work, not from this change.

## 2026-12-22 · Claude · Receipt suggestions

- New `POST /capture/receipt/preview` (`server/src/modules/capture/receipt.ts`): pure, deterministic parsing of noisy Arabic and/or English OCR text into a total (piastres), date, merchant and currency, each with a confidence. Handles Arabic-Indic digits and separators, `1,250.50` / `1.250,50` / `12,50`; prefers net/grand/المطلوب/صافي over plain totals over subtotals; ignores VAT, discount, cash, change, item counts and expiry dates; reads dd/mm (Egyptian order), two-digit years and Arabic/English month names. Nothing is stored. No category suggestion: the SMS preview has no categoriser to reuse and categories are per user.
- Mobile: after OCR the receipt flow calls the endpoint; the editor prefills amount, description and date with an «اقتراح — راجعه قبل الإرسال» hint (uncertain variant under 0.5 confidence) that disappears once the field is edited. A failed call opens the empty editor. Nothing is saved before the user confirms.
- OCR: Android uses Tesseract 4 with bundled `ara` (1.4 MB, fast model) and `eng` (4.1 MB), `ara+eng`. Arabic garbling is the expected limit of the small fast Arabic model on photos (ML Kit has no Arabic). Set page segmentation to auto and kept inter-word spaces (not checked on a device). Better Arabic needs the larger `tessdata_best` ara model (slower, bigger) and image preprocessing, to be judged on real receipts.
- Voice: still the system on-device recogniser only, no cloud fallback. Consent text now says audio stays on the device; unavailable shows a clear message and typing. Whisper decision note: `docs/VOICE-ON-DEVICE.md` (recommendation: spike whisper.cpp small q5_1, download on first use).
- Tests: `src/modules/capture/receipt.test.ts` (24), receipt case in `test/capture.test.ts`, Flutter `test/features/capture` (14, includes prefill and hint). OpenAPI and web types regenerated. Eslint clean on capture; server `tsc` errors are only in other agents' holdings/networth files. `flutter analyze` clean on capture; the localisation file has an unrelated duplicate key (`'حساب جديد'`, ~line 397) from another change.

## 2026-12-22 · Claude · Mobile navigation and sheets

- Back (#21): `HomeShell` pops what the user opened, a tab root returns to Home, and on Home the first back shows «اضغط تاني للخروج» and only a second press within 2 s exits. `/daily-review`, `/family`, `/notifications` and `/tasks` are now top-level routes, so opening them from Plan or Home keeps the previous page under them. The budgets and net-worth shortcuts to obligations use `push` instead of `go`.
- Headers (#39): `NasehAppBar` centres the title on the page whatever sits beside it (back, action or neither); `balanced` is kept but ignored.
- Sheets and menus: every `showModalBottomSheet` already uses the root navigator, so none sit behind the bar. The remaining raw `DropdownButtonFormField`s (quick expense, family, drafts, organizer) are now expanded with the menu capped at 60% of the screen height. The capture editor and statement entry dropdowns are left to the capture owner.
- Add flow: the first account row and picker read «من أنهي حساب» for an expense and «في أنهي حساب» for income; transfers keep «من» and «إلى». The bar's record button is 54 px with even spacing and the bar is slightly wider.
- Tests: `test/features/navigation_back_test.dart` (back to the previous page, nested pop then Home, double press to exit, sheet over the bar, centred title). Goldens regenerated for the bar and the record labels (design_b1/b2/b4/b6, c1/c3/c4/c6, d1/d4/d6, several design_x_*, record_sheet). Other golden failures in the suite come from the dark-mode, auth and plan work in progress.
- Manual: on a device open Plan > Tasks and press back, press back on each tab, press back twice on Home, open every sheet from a tab with the keyboard up.

## 2026-12-22 · Claude · Screenshot audit fixes

- Assistant header wordmark, user chat bubble and the action card now use `NasehPalette` (new `brandSoft` / `brandInk` tokens for tinted surfaces), so they read in dark mode. The chat input no longer paints a filled box inside its pill.
- `CaptureNotice`, capture badge icons, the status pill, hub icons and the shared `SectionHeader` link use the same tinted tokens instead of pale mint with default text.
- Removed the dead «فلترة بالتاريخ» and «التسجيل التلقائي» entries from `SoonFeature`; nothing linked to the first (the working picker is the calendar button in the transactions list). The recurring form row «سجّلها لوحدها لما توصل رسالة» and the transaction-detail placeholder now open the existing bank-message flow (`openCapture(sms)`, which offers the explicit Android scan) with honest copy. `ComingSoonScreen` stays: Naseh, notifications, statement share, split share and others still use it.
- Receipt OCR to suggestions: not done. `shared/openapi.json` only has `/capture/sms/preview` (bank messages, requires sender and consent) and statement extraction; there is no receipt text parse endpoint, and client-side money parsing is out of bounds. Needs a server endpoint first.
- Tests: new dark goldens `design_e1_assistant{_dark,_chat,_chat_dark}`, `design_e2_voice_dark`, `design_e4_review_dark`, `design_e0_hub_dark`; `testApp` takes `dark:`. Regenerated `design_b3_transaction_detail`, `design_c7_add_obligation`, `design_e1_assistant`. `flutter analyze` clean. `design_x_plan_full` and `design_x_plan_empty` goldens fail (timeline row text) in files I did not touch; not caused by this change.

## 2026-12-22 · Claude · Sign-in hardening

- OTP cooldown and hourly limits are checked and recorded under a per-phone/email Postgres advisory lock, so simultaneous requests can no longer all pass.
- Password sign-in has a database-backed lockout (`SignInLockout`, migration `20261222000100`): 5 failures lock the identifier for 15 minutes across addresses and formats, unknown identifiers lock identically, success resets it. New error code `SIGN_IN_LOCKED` (HTTP 429, `retryAfterSeconds`); clients treat it as a generic 429 until mapped.
- Simultaneous first Google sign-ins retry once after a unique violation and both succeed on the same account.
- Suspended accounts get the normal response shape and cooldown for phone and email code requests, but no code is sent.
- Tests: `test/auth-hardening.test.ts` (13) plus auth, auth-credentials, auth-providers, auth-ttl and admin suites; server typecheck and lint. The OpenAPI contract is unchanged.

## 2026-12-22 · Codex · Sign-in providers

- `/v1/auth/providers` now reports phone, email, password, Google and Apple from deployment capabilities. Regenerated the OpenAPI contract and web API types.
- Google account creation, identity linking and session creation now share a transaction, so factor failures roll them back. Phone, email and password sign-in keep OTP/TOTP consumption and session changes in one transaction; failed OTP attempts still persist their retry count.
- Seven auth/config/SMS suites passed 45 tests; three integration suites passed 24 tests after the final helper adjustment. Server typecheck and lint passed. Vitest stayed open after the passing summary and was interrupted.
- Per-identifier OTP request limits can race under simultaneous requests. The auth limiter is process-local and IP-based, with no password identifier lockout; these limits were not changed.

## 2026-12-22 · Codex · Owner screenshot audit
- Audited all 32 WhatsApp images against current mobile code, existing goldens and `docs/FEEDBACK-REVIEW.md`; findings are in `docs/ERRORS-AUDIT-2026-12-22.md`. Source files were untouched; no tests were run.

## 2026-12-22 · Claude · Mobile login redesign

- Replaced the green card and four stacked buttons on the login screen (A5) with a phone-first layout: logo header, inline +20 phone field with «ابعتلي كود», an «أو» divider, outlined «كمّل بـ Google» (drawn multi-colour G) and «كمّل بالإيميل», a password link and a terms caption. The layout intentionally departs from Figma at the owner's request, recorded in `docs/design/PARITY-mobile.md`.
- Phone validation and code request moved into `phone_sign_in.dart` and are shared by the login screen and `/phone`. The prefix chip on `/phone` is now visible against the field.
- `GET /auth/providers` is read once (`sign_in_methods.dart`). Each method shows only when its flag is true; a missing field counts as on, Google must be true, loading never blocks the phone section and an error shows every method. With phone off, a notice replaces it and Google leads. One busy flag disables every action while a code or Google sign-in is in flight.
- Files: `mobile/lib/features/auth/presentation/{welcome_screen,phone_screen,phone_sign_in}.dart`, `application/sign_in_methods.dart`, `data/{auth_models,auth_repository}.dart`, `mobile/lib/core/widgets/{google_mark,naseh_button}.dart`, localisation strings, `test/features/{login_screen,sign_in_flow}_test.dart`, goldens `design_a5_login{,_dark,_google_off}.png`, `design_x_phone.png`, `phone.png`.
- Tests: new login widget tests (validation, providers, fallback, busy, fit at 360x640 and 390x844, text scale 1.3, light and dark), sign-in flow tests, auth goldens and analysis. Results are in the hand-off.
- Manual: open the app signed out, check the layout in light and dark with a large font, enter a number and request a code, try Google and cancel, open email and password, and turn a provider off on the server to see it disappear. The server `/auth/providers` change is landing separately; older servers still work.

## 2026-12-20 · Codex · Live plan verification follow-up

- Live desktop verification confirmed invalid percentages are rejected, 60/20/20 and 35% investment share persist after an unrelated edit and reload, and the timeline shows the unreceived 200 of 1,200 expected.
- The phone screenshot exposed reversed percentage ordering in RTL, and the desktop summary showed the preset while a custom split was active. Corrected both displays and added an end-to-end assertion for the custom summary.
- Published revision `1434ee3` to the static web host and verified the public index and API health. Live phone and desktop views showed the corrected ratios. GitHub CI run `50589607120` completed successfully for Server, Web, Mobile and generated files.
- Android release workflow `50590397626` succeeded and published signed APK and AAB assets in `v0.1.4`. CI run `50590393478` also succeeded. Physical-device testing remains with the owner.

## 2026-12-20 · Codex · Plan and phone layout follow-up

- Added web controls for custom plan percentages and investment share, with validation and explicit allocation on save. Existing custom settings now survive a save of unrelated fields.
- The plan timeline distinguishes received income from the unreceived forecast, and labels goal allocations without implying a bank transfer. Mobile timeline copy follows the same meaning.
- Kept dialog headers and actions visible while scrolling, and fitted the daily-review indicators to narrow screens.
- Server build, both type checks and lint passed. Focused server tests passed 37, web form tests passed 5, Playwright passed 4 across phone and desktop, and focused Flutter tests passed 20. Dart analysis passed.
- External sign-in, push and Naseh service configuration still depend on provider credentials. No provider credentials were added.

## 2026-12-20 · Codex · Live browser review

- Verified the deployed revision, static index, API health and OpenAPI. PM2 reported the API online.
- Tested the live demo account in desktop and phone-sized browser views, including balances, refunds, budgets, goals, debts, split previews, wealth and tasks. No real payments were made.
- Recorded findings and device-testing steps in `docs/LIVE-QA-2026-12-20.md`. Plan settings need a safe custom-allocation save path, and the timeline needs clearer forecast wording. External providers and native-device behavior remain unverified. No application changes were deployed in this review.

## 2026-12-20 · Codex · Feedback fixes and production handoff

- Fixed authentication and linked identities, account ordering and payment methods, financial plan allocations, certificate calculations and daily financial details. The server owns financial calculations.
- Added isolated, expiring demo accounts. The production API uses the demo code only for these accounts. Regular accounts retain their normal authentication.
- Updated web and mobile screens using the Figma design language. Added local Android receipt recognition and on-device voice capture where the device supports it.
- The server integration suite passed 534 tests. Web unit tests passed 232 tests. Mobile analysis passed and 18 focused mobile tests passed. Android Kotlin compilation passed.
- Installed the missing Playwright browser and reran the finance and onboarding flows. All 12 checks passed across phone, tablet and desktop.
- Deployed revision `c397db0` to the production API and static web host. The live index matched the staged build, API health and OpenAPI returned 200, and the web origin passed CORS. The previous static build and private backups were retained.
- GitHub CI passed Server, Web, Mobile and generated-file checks. Published `v0.1.3` with the signed Android APK and app bundle after the release build succeeded.
- Owner testing steps live in `docs/FEEDBACK-TESTING.md`. Production configuration and disabling demo access are documented in `docs/PRODUCTION-TEST-ACCESS.md`.
- Real SMS delivery, Google and email provider configuration, device-specific speech and OCR checks, and the remaining limitations in `docs/FEEDBACK-REVIEW.md` still need verification or setup.

## 2026-12-19 · Codex · Transaction payment-method selection

- Added linked payment methods to the transaction source and destination account selectors. Selections map to the existing account ID and display no separate balance.
- Kept balance visibility preferences and excluded methods whose accounts are unavailable. Five focused tests and web type checking passed.
- Server and mobile files were untouched. No commit.

## 2026-12-19 · Codex · Daily detail and account management

- Wired the dashboard disclosure to server-provided daily income, spending and signed net. Kept it secondary to the W3 hero and existing cards.
- Added settings flows for verified email, phone and Google linking. Added payment-method management and explicit account ordering under Accounts. Payment methods reference an active bank account and have no separate balance.
- Switched the new calls to the generated API client. Added fund labels and list inclusion to resolve the updated finance types.
- Five focused test files passed with eight tests. Web type checking and ESLint passed. The daily detail test also passed after tightening the signed-net assertions.
- Payment methods can be managed here. The transaction API does not currently accept a payment-method ID for recording individual transactions. No commit.

## 2026-12-19 · Codex · Web UX and authentication handoff

- Web work is in progress. Mobile and server changes are being handled separately. Please keep the shared auth flow aligned: phone OTP remains available, email requests a code then verifies it, password login accepts an identifier and password and prompts for TOTP on TOTP_REQUIRED. Google uses the existing provider flow.
- Auth settings should support setting a password and explicit authenticator setup, code verification and recovery-code display. Keep recovery codes private and available for copying at setup. Confirm the final TOTP request and response shapes with the server owner before wiring.
- The confirmed API also accepts TOTP on phone, email and Google verification. Web retains the initial credential during the second-step prompt. Security changes require a sign-in within ten minutes.
- Mobile handoff: a wrong second factor after a valid phone or email code can consume that first code. The user may need to request a new code. Server owner should review whether factor validation and code consumption can be made atomic.

## 2026-12-19 · Codex · Web feedback fixes

- Updated the dashboard hero and daily details to show the API's running income and spending totals, with chronological dates, a keyboard-operable day selector and balance-hiding support. The API does not provide daily net income or separate daily amounts yet.
- Improved field and dialog contrast, keyboard navigation, RTL arrows, mobile access to More, and the optional tour. Onboarding now requires an explicit balance for selected accounts and no longer shows a client-calculated total.
- Wired password and email sign-in, second-factor prompts for phone, email, password and Google, and security settings for passwords and authenticators. Security changes require a recent sign-in. Email and Google need their server provider configuration.
- Updated the onboarding browser test and added focused tests for daily details, credential retries and explicit balances. Six focused test files passed with 16 tests. Web type checking and lint passed.
- Playwright could not start its temporary API server and reported an unhandled startup exception. Responsive browser verification remains pending. Test onboarding and the dashboard at 390, 768 and 1440 once the test server starts.
- Web changes remain uncommitted. Server and mobile work in the shared workspace belongs to their respective owners.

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

## 2026-12-19 · Codex · Financial mobile feedback backend

- Added migration `20261221000100_finance_feedback` for payment methods, custom plan allocation, fund holdings, actual yield records and admin-managed investment labels. Preserved the concurrently added authentication schema and its separate migration.
- `GET/POST /v1/payment-methods` and `PATCH/DELETE /v1/payment-methods/:id` manage labels linked to owned active bank accounts. Create and update accept `accountId`, `name` and optional `institution`. Clients use the returned bank `accountId` in ordinary transaction requests. A payment method has no separate balance or ledger. Existing independent wallets and their balances are preserved. Previously duplicated balances require owner reconciliation because the server cannot determine which historical entries represent real money.
- `PUT /v1/accounts/order` takes `{accountIds: [...]}` containing each active account exactly once and returns the account list. New and restored accounts append to the active order. Account responses expose `sortOrder`.
- `PATCH /v1/plan` accepts `allocation: {essentials, wants, savings} | null` and `investmentPercent` from 0 to 100. Allocation must contain integer percentages totaling 100. Null or explicitly selecting a preset restores preset allocation. Target amounts distribute every piastre, including rounding remainders. The `investment` response divides the savings bucket into an investment target and remaining savings. Existing safe-to-spend inputs follow actual obligations, planned goals and reservations.
- `FUND` holdings use confirmed manual values and optional purchase dates. `GET /v1/investment-types` lists catalog labels. Admins can create them via `POST /v1/admin/investment-types` with `kind`, `nameAr`, `nameEn`, and rename or disable them via `PATCH /v1/admin/investment-types/:id` with `nameAr`, `nameEn`, `active`. Holdings accept optional `investmentTypeId`. Calculation kinds are fixed and disabled labels remain available for existing holdings.
- `POST /v1/holdings/:id/yields` uses the normal idempotency and currency headers. Cash distributions accept `amount`, optional `accountId`, `occurredAt` and optional confirmed current fund `manualValue`. With an account they credit that balance and its history once. Fund reinvestment accepts `amount`, mandatory confirmed `manualValue` and optional `occurredAt`, with no cash movement. Holding detail exposes `yields`, `cashYield` and `reinvestedYield`. Certificates expose scheduled accrued/paid estimates separately from actual recorded paid interest, and net worth uses principal until closed. Cash payouts are tracked separately from ordinary income and expenses.
- Clients still need to wire these endpoints and distinguish actual cash receipts from scheduled estimates. Legacy duplicate-wallet reconciliation, linked manual-fund/certificate principal purchases and maturity redemption, correction of yield records, and provider-driven fund prices remain open. No deployment, commit or handwritten client edits in this finance work.
- Server typecheck and scoped ESLint passed. The six feedback integration tests and 98 existing account, plan, holding and net-worth tests passed against embedded PostgreSQL. Vitest remained open during Windows database teardown after reporting success, so the two completed runs were interrupted. Generated OpenAPI and web types are pending coordinated generation after the concurrent authentication changes are ready.

## 2026-12-19 · Codex · Certificate redemption and distribution correction

- Added `20261221000200_certificate_redemption` for one full redemption record per certificate. `POST /v1/holdings/:id/redeem` accepts the actual principal received in integer piastres, optional `accountId` and `occurredAt`. The amount may be below the original principal to reflect a real early-redemption loss. Any interest is recorded separately. A zero recovery can be tracked without a receiving account. Redemption closes the holding, removes its value from net worth, and credits the optional EGP account atomically. The response exposes `redemption` with `amount`, `accountId`, `occurredAt`, `principalLoss`, and certificate status `REDEEMED`. Actual interest received less principal loss is the realized result. Redemption does not create ordinary income.
- `POST /v1/holdings/:id/yields/:yieldId/correct` takes the same full distribution body as recording a payout. Omit `accountId` to unlink a cash receipt, or supply another owned active EGP account to replace the credit. If `occurredAt` is omitted, the previous receipt date is retained. The original amount is excluded when calculating the new total. `POST /v1/holdings/:id/yields/:yieldId/void` removes an erroneous yield and reverses its historical balance effect. It accepts `{}` for stock and certificate distributions. Both operations require explicit current `manualValue` for funds, including cash corrections, to avoid inventing a valuation correction. They remain available on closed holdings and may correct actual interest after redemption. All three endpoints require the existing financial idempotency and currency-revision headers.
- Redeemed certificates cannot be reopened, edited through the generic holding editor, or deleted. Accounts with redemption receipts must be archived if no longer used. Existing tracking-only certificate closure remains available. Completed full redemptions have no correction or partial-redemption endpoint yet. Yield correction replaces or removes the existing record and recomputes balance history. No separate immutable correction log was introduced.
- Funds retain the user's manual valuation and report `priceStatus: MISSING_PROVIDER`. No automated prices or projected market returns were introduced. No OpenAPI generation, client changes, commits, or deployment work in this follow-up.
- Verification passed server typecheck and scoped ESLint. All 82 integration tests across financial feedback, holdings, net worth and accounts passed on embedded PostgreSQL, including all ten feedback tests in a separate focused run. Both test processes were interrupted after reporting successful results because Windows database teardown remained open.


## 2026-12-19 · Codex · Mobile feedback implementation

- Reviewed Figma Mobile A2, A8 and B1 and the existing component/route structure. Root overlays now cover the floating tab bar; the record button is centered with equal-width tab groups, detail links preserve the previous route, and app-bar back supports a root navigator fallback. The home chart uses matching RTL point order and date axes, with tap/drag details from dashboard dayIncome/daySpending/dayNet. Older deployments display explicitly labeled cumulative totals if daily fields are missing.
- Updated shared dark fields, menus, dialogs, tiles, chips, segmented controls and selected labels. Income account direction is «إلى». Transaction date filters use existing from/to API boundaries, with the selected end day included and an explicit clear action. Home date selection opens the filtered transaction list.
- Added arbitrary salary-day selection and editing via /me, a repeatable introduction, clear SMS sender/permission and notification states, local verified PIN replacement, and native launcher icon assets based on the existing Naseh logo. Android and iOS display name is Naseh. The native OCR/voice work is with the owner.
- Mobile email OTP, password login, phone/password/email authenticator challenge, password setting, authenticator setup/enable/disable and recovery-code display use the owner's auth endpoints. Google mobile SDK sign-in and identity-linking UI remain pending; email requires configured SMTP. Security settings need recent sign-in, and the server currently does not expose a credential-status field in /me, so the enable/disable actions remain explicit rather than showing a guessed setting state.
- Integrated active account ordering, linked payment methods that select their actual bank account (no independent balance), custom plan allocation and investment share, fund holdings, actual cash/reinvested distribution creation/correction/void and full certificate redemption. New financial writes use the existing idempotency and currency-revision transport. Admin investment type catalog editing belongs to web; mobile custom catalog binding, historical payout date entry and redemption correction remain pending. Device verification, server deployment and legal/privacy text approval are outstanding. Client date range boundaries use the device's local calendar.
- Test and verification details are recorded below. No commit, push, server/web/generated file changes by this mobile UI work. Native source changes in progress by the owner are excluded from the following mobile UI file inventory.

### Mobile UI files and test fixtures touched

- `mobile/android/app/src/main/AndroidManifest.xml`
- `mobile/android/app/src/main/res/mipmap-hdpi/ic_launcher.png`
- `mobile/android/app/src/main/res/mipmap-mdpi/ic_launcher.png`
- `mobile/android/app/src/main/res/mipmap-xhdpi/ic_launcher.png`
- `mobile/android/app/src/main/res/mipmap-xxhdpi/ic_launcher.png`
- `mobile/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png`
- `mobile/ios/Runner/Assets.xcassets/AppIcon.appiconset/Icon-App-1024x1024@1x.png`
- `mobile/ios/Runner/Assets.xcassets/AppIcon.appiconset/Icon-App-20x20@1x.png`
- `mobile/ios/Runner/Assets.xcassets/AppIcon.appiconset/Icon-App-20x20@2x.png`
- `mobile/ios/Runner/Assets.xcassets/AppIcon.appiconset/Icon-App-20x20@3x.png`
- `mobile/ios/Runner/Assets.xcassets/AppIcon.appiconset/Icon-App-29x29@1x.png`
- `mobile/ios/Runner/Assets.xcassets/AppIcon.appiconset/Icon-App-29x29@2x.png`
- `mobile/ios/Runner/Assets.xcassets/AppIcon.appiconset/Icon-App-29x29@3x.png`
- `mobile/ios/Runner/Assets.xcassets/AppIcon.appiconset/Icon-App-40x40@1x.png`
- `mobile/ios/Runner/Assets.xcassets/AppIcon.appiconset/Icon-App-40x40@2x.png`
- `mobile/ios/Runner/Assets.xcassets/AppIcon.appiconset/Icon-App-40x40@3x.png`
- `mobile/ios/Runner/Assets.xcassets/AppIcon.appiconset/Icon-App-60x60@2x.png`
- `mobile/ios/Runner/Assets.xcassets/AppIcon.appiconset/Icon-App-60x60@3x.png`
- `mobile/ios/Runner/Assets.xcassets/AppIcon.appiconset/Icon-App-76x76@1x.png`
- `mobile/ios/Runner/Assets.xcassets/AppIcon.appiconset/Icon-App-76x76@2x.png`
- `mobile/ios/Runner/Assets.xcassets/AppIcon.appiconset/Icon-App-83.5x83.5@2x.png`
- `mobile/ios/Runner/Info.plist`
- `mobile/lib/core/localization/naseh_localizations.dart`
- `mobile/lib/core/network/api_client.dart`
- `mobile/lib/core/network/api_exception.dart`
- `mobile/lib/core/network/financial_keys.dart`
- `mobile/lib/core/routing/app_router.dart`
- `mobile/lib/core/theme/app_theme.dart`
- `mobile/lib/core/widgets/form_page.dart`
- `mobile/lib/core/widgets/line_chart.dart`
- `mobile/lib/core/widgets/naseh_app_bar.dart`
- `mobile/lib/core/widgets/sheet_parts.dart`
- `mobile/lib/features/accounts/presentation/account_sheet.dart`
- `mobile/lib/features/accounts/presentation/accounts_screen.dart`
- `mobile/lib/features/assistant/presentation/assistant_screen.dart`
- `mobile/lib/features/auth/application/session_controller.dart`
- `mobile/lib/features/auth/data/auth_repository.dart`
- `mobile/lib/features/auth/presentation/code_screen.dart`
- `mobile/lib/features/auth/presentation/onboarding/onboarding_screen.dart`
- `mobile/lib/features/auth/presentation/setup/salary_step.dart`
- `mobile/lib/features/auth/presentation/setup/sms_step.dart`
- `mobile/lib/features/auth/presentation/setup_screen.dart`
- `mobile/lib/features/auth/presentation/welcome_screen.dart`
- `mobile/lib/features/budgets/presentation/budget_sheet.dart`
- `mobile/lib/features/capture/presentation/bank_sms_scan.dart`
- `mobile/lib/features/debts/presentation/debt_payment_sheet.dart`
- `mobile/lib/features/debts/presentation/debt_sheet.dart`
- `mobile/lib/features/debts/presentation/person_picker.dart`
- `mobile/lib/features/debts/presentation/person_screen.dart`
- `mobile/lib/features/debts/presentation/person_sheet.dart`
- `mobile/lib/features/debts/presentation/settle_sheet.dart`
- `mobile/lib/features/family/presentation/family_sheets.dart`
- `mobile/lib/features/finance/application/finance_actions.dart`
- `mobile/lib/features/finance/application/finance_providers.dart`
- `mobile/lib/features/finance/application/wealth_actions.dart`
- `mobile/lib/features/finance/application/wealth_providers.dart`
- `mobile/lib/features/finance/data/finance_models.dart`
- `mobile/lib/features/finance/data/finance_repository.dart`
- `mobile/lib/features/finance/data/plan_models.dart`
- `mobile/lib/features/finance/data/transaction_filter.dart`
- `mobile/lib/features/finance/data/wealth_models.dart`
- `mobile/lib/features/finance/data/wealth_repository.dart`
- `mobile/lib/features/goals/presentation/contribution_sheet.dart`
- `mobile/lib/features/goals/presentation/contributions_sheet.dart`
- `mobile/lib/features/goals/presentation/goal_sheet.dart`
- `mobile/lib/features/home/presentation/budgets_card.dart`
- `mobile/lib/features/home/presentation/debts_card.dart`
- `mobile/lib/features/home/presentation/goals_card.dart`
- `mobile/lib/features/home/presentation/home_accounts.dart`
- `mobile/lib/features/home/presentation/home_hero.dart`
- `mobile/lib/features/home/presentation/home_screen.dart`
- `mobile/lib/features/home/presentation/home_shell.dart`
- `mobile/lib/features/home/presentation/safe_to_spend_card.dart`
- `mobile/lib/features/home/presentation/upcoming_card.dart`
- `mobile/lib/features/investments/presentation/investments_screen.dart`
- `mobile/lib/features/lock/presentation/pin_setup_screen.dart`
- `mobile/lib/features/networth/presentation/net_worth_parts.dart`
- `mobile/lib/features/networth/presentation/net_worth_sheets.dart`
- `mobile/lib/features/notifications/presentation/notifications_screen.dart`
- `mobile/lib/features/plan/application/plan_form.dart`
- `mobile/lib/features/plan/presentation/health_explainer.dart`
- `mobile/lib/features/plan/presentation/plan_screen.dart`
- `mobile/lib/features/plan/presentation/plan_sections.dart`
- `mobile/lib/features/plan/presentation/plan_settings_sheet.dart`
- `mobile/lib/features/push/native_push_settings.dart`
- `mobile/lib/features/record/presentation/account_picker.dart`
- `mobile/lib/features/record/presentation/record_fields.dart`
- `mobile/lib/features/record/presentation/record_sheet.dart`
- `mobile/lib/features/recurring/presentation/pay_sheet.dart`
- `mobile/lib/features/recurring/presentation/recurring_pickers.dart`
- `mobile/lib/features/settings/presentation/settings_screen.dart`
- `mobile/lib/features/transactions/presentation/refund_sheet.dart`
- `mobile/lib/features/transactions/presentation/transaction_filters.dart`
- `mobile/lib/features/transactions/presentation/transactions_screen.dart`
- `mobile/lib/features/wealth/application/holding_form.dart`
- `mobile/lib/features/wealth/presentation/add_asset_sheet.dart`
- `mobile/lib/features/wealth/presentation/form_sheet.dart`
- `mobile/lib/features/wealth/presentation/holding_form_sheet.dart`
- `mobile/lib/features/wealth/presentation/holding_sheet.dart`
- `mobile/lib/features/wealth/presentation/limit_sheet.dart`
- `mobile/lib/features/wealth/presentation/trade_sheet.dart`
- `mobile/lib/features/wealth/presentation/wealth_style.dart`
- `mobile/test/features/push/native_push_test.dart`
- `mobile/test/features/settings/settings_test.dart`
- `mobile/test/features/sign_in_flow_test.dart`
- `mobile/test/goldens/accounts.png`
- `mobile/test/goldens/design_a10_sms.png`
- `mobile/test/goldens/design_a2_onboarding_1.png`
- `mobile/test/goldens/design_a4_onboarding_3.png`
- `mobile/test/goldens/design_a5_login.png`
- `mobile/test/goldens/design_a8_salary.png`
- `mobile/test/goldens/design_b1_home.png`
- `mobile/test/goldens/design_b2_transactions.png`
- `mobile/test/goldens/design_b4_record.png`
- `mobile/test/goldens/design_b5_transfer.png`
- `mobile/test/goldens/design_b6_accounts.png`
- `mobile/test/goldens/design_b7_account_detail.png`
- `mobile/test/goldens/design_c1_budgets.png`
- `mobile/test/goldens/design_c3_plan.png`
- `mobile/test/goldens/design_c4_goals.png`
- `mobile/test/goldens/design_c6_obligations.png`
- `mobile/test/goldens/design_d1_debts.png`
- `mobile/test/goldens/design_d4_net_worth.png`
- `mobile/test/goldens/design_d6_investments.png`
- `mobile/test/goldens/design_extra_golden_test.dart`
- `mobile/test/goldens/design_f6_settings.png`
- `mobile/test/goldens/design_x_add_asset_kinds.png`
- `mobile/test/goldens/design_x_currency_picker.png`
- `mobile/test/goldens/design_x_goals_empty.png`
- `mobile/test/goldens/design_x_home_empty.png`
- `mobile/test/goldens/design_x_home_safe.png`
- `mobile/test/goldens/design_x_home_safe_over.png`
- `mobile/test/goldens/design_x_investments_certificates.png`
- `mobile/test/goldens/design_x_investments_empty.png`
- `mobile/test/goldens/design_x_net_worth_empty.png`
- `mobile/test/goldens/design_x_net_worth_error.png`
- `mobile/test/goldens/design_x_net_worth_notes.png`
- `mobile/test/goldens/design_x_plan_full.png`
- `mobile/test/goldens/design_x_plan_settings.png`
- `mobile/test/goldens/home_data.png`
- `mobile/test/goldens/record_sheet.png`
- `mobile/lib/features/accounts/presentation/payment_methods_screen.dart`
- `mobile/lib/features/auth/presentation/credential_screen.dart`
- `mobile/lib/features/settings/presentation/security_settings_screen.dart`
- `mobile/lib/features/wealth/presentation/distribution_dialog.dart`
- `mobile/test/features/mobile_feedback_test.dart`

### Verification and owner handoff

- An initial 39 focused tests passed. Expanded feature/core run reported 297 passing and four failing (changed notification text, settings scroll, a leaked test semantics handle and the challenge test waiting on a busy animation). The four issues were corrected; the next 76-test focused run passed 75 and exposed an investments-group caption regression. The caption was fixed and the final wealth/feedback rerun passed all 20 tests. Password challenge, PIN replacement, shared UI and settings were among the passing focused tests. Full feature/core was not subsequently rerun as one command.
- Flutter golden regeneration passed all 129 tests, including the settings currency picker after making it scroll into view. After final investment changes, all 24 focused wealth golden tests passed again. The regenerated goldens are in the file inventory above. Native application build and real-device interaction were not exercised in this task.
- Manual acceptance: on a phone in Arabic and English, tap the centered record action, open a dropdown and nested modal, dismiss with system back, and return from a card detail to its originating page. Tap different chart points; check daily income, spending and net with the new dashboard contract. Filter transactions by date, clear the filter, set and change a salary day, then change the PIN using the current PIN. Reopen the app with the new PIN. Check both themes and the launcher icon. Create a bank-linked payment method and select it while recording without creating another account, reorder accounts, save a custom allocation totaling 100%, and verify an actual fund/certificate payout using server-returned balances. Verify email/password/TOTP on a configured deployment.
- Final Flutter analysis reported **No issues found** after formatting the final salary-day and certificate fixes.

## 2026-12-19 · Codex · Mobile Google and identity linking

- Added official `google_sign_in` 7.2.0 plus its pinned transitive lockfile. Google sign-in checks local OAuth IDs and `GET /auth/providers` before the native account picker, sends only the returned ID token to `POST /auth/google`, supports the existing TOTP retry, and keeps the resulting Naseh session in the existing token store. Cancellation performs no login request. The Google account is signed out of the plugin after proof acquisition so a later link/login can choose an account again.
- Added Settings → Account security → Linked sign-in methods, using `/auth/link/google`, `/auth/link/email`, and `/auth/link/phone`. Email and phone linking use their existing OTP request endpoints, verify against the linking endpoint, then refresh the existing profile. They never use the public sign-in verification endpoints. Server recent-sign-in, conflicting identity and unconfigured-provider errors are shown in the UI. The server does not currently return a Google-identity-linked flag in `/me`, so Google linking is offered as an action without claiming a particular linked status.
- The router now refreshes auth redirects when the signed-in user, onboarding gate or lock state changes, preserving the page stack when linking refreshes the same user's profile.
- Configuration: register an Android OAuth client for the application package and actual signing-certificate SHA-1, and a web OAuth client for the server audience. Put the web client ID in the mobile build's `NASEH_GOOGLE_SERVER_CLIENT_ID` and in server `GOOGLE_CLIENT_IDS`. On iOS also use a registered iOS bundle-client ID in `NASEH_GOOGLE_IOS_CLIENT_ID`, and add `NASEH_GOOGLE_IOS_REVERSED_CLIENT_ID = com.googleusercontent.apps.<client-id-prefix>` to the ignored `mobile/ios/Flutter/GoogleSignIn.local.xcconfig`. The app checks the actual registered iOS callback scheme before initializing the SDK. No OAuth secrets or IDs are hardcoded. Build with the configured Dart defines; update the release build environment when ready. Official setup references: https://pub.dev/packages/google_sign_in_android and https://pub.dev/packages/google_sign_in_ios.
- Files: `mobile/pubspec.yaml`, `mobile/pubspec.lock`, `mobile/.env.example`, `mobile/ios/.gitignore`, `mobile/ios/Flutter/{Debug,Release}.xcconfig`, `mobile/ios/Runner/{Info.plist,AppDelegate.swift}`, `mobile/lib/core/config/app_config.dart`, `mobile/lib/core/localization/naseh_localizations.dart`, `mobile/lib/core/network/api_exception.dart`, `mobile/lib/core/routing/app_router.dart`, `mobile/lib/features/auth/data/{auth_repository,google_identity}.dart`, `mobile/lib/features/auth/application/{google_proof,session_controller}.dart`, `mobile/lib/features/auth/presentation/welcome_screen.dart`, `mobile/lib/features/settings/presentation/{security_settings_screen,identity_settings_screen}.dart`, and `mobile/test/features/{sign_in_flow_test,google_identity_test}.dart`.
- Device acceptance requires configured OAuth and SMTP/SMS on the server. Test a Google sign-in, cancel, account switching, Google TOTP challenge and linking both contact types to an already signed-in account. Confirm that existing identities cannot be linked to other accounts. iOS plist parsed successfully, and native Android/iOS device sign-in has not been run. No Android OCR/voice source edits, server/web edits, commit or push in this follow-up.
