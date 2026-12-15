# Web design parity

Figma file `DmhNpguH4CWB7jr7Uo1Ak6`. Each screen was compared at 1440 wide against seeded data shaped like the frame, and at 390 against the matching phone frame where one exists.

Status: **matched** means the only differences left are the ones listed, each with its reason.

| Screen | Figma node | Code | Status | Remaining differences and why |
|---|---|---|---|---|
| Foundations and components | 19:2, 22:70 | `web/src/components/ui`, `shared/tokens/tokens.json` | matched | Tokens were added (ink 800, warning 700, orange, pink, violet, sky, radius xs and field); none renamed. |
| App shell (top bar, phone tab bar) | W frames, B frames | `web/src/components/layout`, `web/src/app/nav.ts` | matched | Avatar opens a menu with the sections that have no tab; admins also see the console link. Tabs for later phases open «قريبًا». |
| W3 home | 36:472, 29:542 | `web/src/features/home` | matched | Streak and advisor show «قريبًا» (later phases, no invented numbers). «تقدر تصرف النهارده» and the goals card use the dashboard's `safeToSpend` and `goals`; when today's share is used up, over plan or without income, a sentence replaces the bar, and the card shows up to three goals, behind ones in amber. Month chip links to the transactions page because the dashboard has no month selector. Subtitle counts today's entries: the API has no last-sync time. Upcoming, debts, top categories and subscription cards have no frame and sit below. Budgets keep the API order. Phone hero title has no chevron. |
| W4 transactions | 36:724, 29:686 | `web/src/features/transactions` | matched | Source is always «يدوي» until SMS capture exists. «النوع» shows the transaction type: there is no necessity field. Extra ⋯ menu, edit and refund keep existing features reachable. The phone view shows the API's day total in each day heading and a net card beside income and spending; the desktop table has no day headings, as in the frame. The detail panel adds «*** last4» beside an account's name when the API has one. Export and import open «قريبًا». |
| W5 add transaction | 38:640, 29:910 | `web/src/features/transactions/TransactionDialog.tsx` | matched | All server categories are listed. Name and «متحسبهاش» sit under «تفاصيل أكتر». The budget banner states what is left (no money math in the client). No voice hint; capture shortcuts open «قريبًا». A transfer shows the fee rule with its rate and limits, and «فاضل بعد التحويل», both from the fee quote. |
| W6 accounts | 38:861, 29:1102 | `web/src/features/accounts` | matched | No last-sync subtitle. Six-month balance chart is «قريبًا». The add tile is the last cell of the grid. No per-institution icons. «اعرض الحسابات المؤرشفة» is extra. |
| W1 sign in | 45:2162, 25:473 | `web/src/features/auth/SignInPage.tsx`, `BrandPanel.tsx`, `PhoneArt.tsx` | matched | Apple, email and English open «قريبًا»; Google does too unless a client id is configured, in which case Google's own button takes that slot. «+20» is the only country. The phone frame has no number field, so the field sits under its welcome card. The sample figures in the illustration are the design's, not user data. |
| W2 first-time setup | 36:354 | `web/src/features/auth/OnboardingPage.tsx`, `AccountPicker.tsx` | matched | The frame's category chip is 20 wide; it is drawn as the 40 px square icon. The total echoes the typed balances and leaves out the card; accounts are saved on the last step. No phone frame: tiles go two per row. |
| W7 budgets | 38:1064, 30:953 | `web/src/features/budgets` | matched | Budgets cover the current period only: no month selector, no «انسخ من الشهر اللي فات», no calendar button on the phone. «ناصح بيقولك» opens «قريبًا». Numbers on cards use thousands separators and the daily allowance («يعني X ج.م في اليوم») is the server's summary figure, rounded to whole pounds. The fourth summary panel has no stray currency. The donut's «الباقي» is computed from the real remainder. The phone lists every budget, most used first. |
| W8 plan | 38:1339, 30:1177 | `web/src/features/plan` | matched | Header has no «اتحدثت …» date (the API has no update time). «اسأل ناصح عن خطتك» opens «قريبًا». The score arc, bucket bars and emergency card draw the server's figures; a bar width is spent over planned, nothing more. The insight row shows the insights the server returns (the design shows three). Settings (strategy, savings %, expected income, emergency months) sit in the «عدّل الخطة» dialog; on phones the strategy list also switches the strategy in place. The phone has the four pillars of the score (a fifth, budgets, appears once it can be judged) and no «إزاي بنحسبها» link. The phone shows no timeline, emergency or insight cards, as in the frame. |
| W9 goals | 39:1058, 30:1293 | `web/src/features/goals` | matched | The dark hero is the server's nearest goal; the four cards beside it are the other unfinished goals (the design shows exactly four; more wrap). «حوّل لهدف» opens the deposit dialog on the nearest goal. «الكل» has nowhere to go (no contributions list page) and is left out, and the black «شارك» banner has no data source, so the last finished goal's note takes that slot under the advisor card. The chart's data is the server's 12-month series, so its shape follows the user's history. Card numbers have thousands separators. The phone leads with the priority goal (else the nearest). |
| Goal detail | 30:1384 | `web/src/features/goals/GoalDetailPage.tsx` | matched | Title and status badge sit above the hero instead of in the phone top bar; the options (edit, archive, delete) are the «…» menu on phones with a confirm dialog for delete, and buttons on larger screens (two-tap delete). The bottom buttons sit under the stats rather than pinned above the tab bar. Each contribution has a delete cross. |
| W10 obligations and subscriptions | 39:1276, 30:1470 | `web/src/features/recurring` | matched | The «اتدفع» panel and the phone progress bar use the API's paid-this-month figures; the panel's «4 من 7» counts the payments still on the calendar, so it reads «N دفعات» until the calendar loads. The calendar shows upcoming and overdue only, with no paid ticks. No «اشتراك مش مستخدم» note. The phone has a 7-day strip in place of the month grid. «كل المدفوعات» (tabs by kind) and the suggestions card sit under the frame. |
| W11 debts and people | 39:1561, 31:1328 | `web/src/features/debts` | matched | The ledger has no account column (the statement does not return one). The reminder strip reports the last payment only; the repayment agreement is not stored. A person's subtitle shows their latest debt, there is no last-movement field. «فكّره على واتساب» shows only when the person has a number and owes the user. Multi-select bulk settling moved to the person page («سدد كل اللي ليك/عليك»). The phone has the list only: a person opens their own page. |
| W14 credit cards | 40:1611, 31:1989 | `web/src/features/cards` | matched | New `/cards` page (menu: «بطاقات الائتمان»). The advisor tip is «قريبًا»; no interest estimate. Installments list shows only recurring installments linked to the card. The statement banner uses the card summary the API returns. The phone shows all cards in a swipe row instead of one card. |
| W18 split bill | 42:1902, 33:2254 | `web/src/features/splits` | matched | Shown for an existing split (the result state of the design). The method tabs of the design are not shown on the result: the method is fixed after creating. «ابعت للكل» opens WhatsApp with the share link. «الغي» deletes the split after a second tap. The phone puts the shares before the items. Share-link regeneration is a small extra. |
| W20 settings | 42:2252, 33:2452 | `web/src/features/settings` | matched | No PIN, biometrics, hide balances, auto-capture or delete-account: the web app and API have none of them. The side menu jumps to sections or opens the matching page (auto-capture, notifications and export are «قريبًا»). Sign-out of all devices stands in for «الأجهزة المتصلة». |
| W21 premium | 42:2447, 33:2560 | `web/src/features/subscription` | matched | The current plan banner and cancel/resume sit above the plan cards. Family has no checkout yet («قريبًا»). No payment-method footer: payments are a later phase. The percentage saved is derived from the plan prices. |
| W22 empty state | 42:2586 | `web/src/features/transactions/FirstRunEmpty.tsx` | matched | Only the empty-month state applies. The bell opens the «قريبًا» page; the notification list is a later phase. «اربط تليجرام» and «استورد كشف حساب» open «قريبًا». |

## No Figma frame

These use the shared components and tokens, so they follow the design language, but have not been designed. Kept for a later design pass.

- Setup steps 1 (name, currency) and 3 (salary day)
- Sign-in code step
- «قريبًا» pages, signed in and signed out
- «المزيد» page and the avatar menu
- Account detail, card panel, account dialog, balance adjust dialog
- Goal dialog, deposit and withdraw dialog, plan settings dialog, desktop goal detail
- Budget detail, budget dialog
- Recurring detail, recurring dialog, pay dialog, suggestions card, the «كل المدفوعات» list
- Debt detail, debt dialog, payment and settle dialogs
- People list, person detail, statement and its print view, person and merge dialogs
- Splits list, split builder, public split page
- Current-plan card of the subscription page
- Admin console (overview, users, user detail, plans, audit log)
- Refund form, bulk selection bar, category creation inside the record dialog
- Empty, loading and error states

### Restyled to the Figma language

Compared at 1440 and 390 against the Components page and W3/W5/W7/W11. Each fix is a shared piece, not per-screen CSS.

- **Detail pages** (account, budget, recurring, debt, person): new `components/layout/DetailShell`. The back link and the actions (secondary buttons, danger last) sit in one header row, as the W11 header does, instead of a plain-text actions card; the main card and the secondary cards sit in two columns; on phones the actions stretch to full-width buttons.
- **Dialogs and sheets**: `Dialog` footer buttons are 52 px with the field radius; every cancel is the bordered secondary button (was bare text), matching W5.
- **Dates**: new `components/ui/DayField` («15 ديسمبر 2026» with the calendar icon, western digits) replaces the browser's `mm/dd/yyyy` input in the debt, payment, recurring and split forms.
- **Admin overview**: KPI tiles use the shared `StatGrid` and `StatPanel`.
- **«المزيد» and «قريبًا» link lists**: new `components/ui/MenuRow` (tinted icon tile, label, chevron); the list is no longer stretched across the desktop width.
- **Empty states**: the action button has its own gap under the text.
- **Error states**: whole-page load failures use the new `PageError` (the empty-state card with a warning tile) instead of a stray red line.
- **Search fields**: the browser's blue clear cross is hidden.

Still plain by design: the loading spinner (no skeleton in the design), the statement print view (printed, not styled), and the public split page, whose header and cards already follow the shared card and button styles.

The colours these add on top of the Figma set are the status tints already in the tokens (info, danger, warning).

## API gaps

Omitted from the screens instead of inventing numbers.

- Budgets: month selector, copy from last month, per-month history on the list.
- Recurring: unused-subscription flag, paid occurrences on the calendar (only the month's total comes back).
- People and debts: account on statement lines, last-movement date, repayment agreement.
- Settings: PIN, biometrics, hide-balances, connected devices list, delete account, member-since-plan details.
- Credit cards: interest estimate for paying only the minimum.
- Payments: payment methods and checkout for paid plans.
- Notifications: the list itself.

- Goals: a contributions list across goals («الكل»), and the celebratory «شارك» banner.
- Plan: the time the plan was last updated.
