# Web design parity

Figma file `DmhNpguH4CWB7jr7Uo1Ak6`. Each screen was compared at 1440 wide against seeded data shaped like the frame, and at 390 against the matching phone frame where one exists.

Status: **matched** means the only differences left are the ones listed, each with its reason.

| Screen | Figma node | Code | Status | Remaining differences and why |
|---|---|---|---|---|
| Foundations and components | 19:2, 22:70 | `web/src/components/ui`, `shared/tokens/tokens.json` | matched | Tokens were added (ink 800, warning 700, orange, pink, violet, sky, radius xs and field); none renamed. |
| App shell (top bar, phone tab bar) | W frames, B frames | `web/src/components/layout`, `web/src/app/nav.ts` | matched | Avatar opens a menu with the sections that have no tab; admins also see the console link. Tabs for later phases open «قريبًا». |
| W3 home | 36:472, 29:542 | `web/src/features/home` | matched | Streak, safe to spend, advisor and goals show «قريبًا» (later phases, no invented numbers). Month chip links to the transactions page because the dashboard has no month selector. Subtitle counts today's entries: the API has no last-sync time. Upcoming, debts, top categories and subscription cards have no frame and sit below. Budgets keep the API order. Phone hero title has no chevron. |
| W4 transactions | 36:724, 29:686 | `web/src/features/transactions` | matched | Source is always «يدوي» until SMS capture exists. «النوع» shows the transaction type: there is no necessity field. Extra ⋯ menu, edit and refund keep existing features reachable. Phone view has no net card or per-day totals (the API does not return them). Export and import open «قريبًا». |
| W5 add transaction | 38:640, 29:910 | `web/src/features/transactions/TransactionDialog.tsx` | matched | All server categories are listed. Name and «متحسبهاش» sit under «تفاصيل أكتر». The budget banner states what is left (no money math in the client). No voice hint; capture shortcuts open «قريبًا». |
| W6 accounts | 38:861, 29:1102 | `web/src/features/accounts` | matched | No last-sync subtitle. Six-month balance chart is «قريبًا». The add tile is the last cell of the grid. No per-institution icons. «اعرض الحسابات المؤرشفة» is extra. |
| W1 sign in | 45:2162, 25:473 | `web/src/features/auth/SignInPage.tsx`, `BrandPanel.tsx`, `PhoneArt.tsx` | matched | Apple, email and English open «قريبًا»; Google does too unless a client id is configured, in which case Google's own button takes that slot. «+20» is the only country. The phone frame has no number field, so the field sits under its welcome card. The sample figures in the illustration are the design's, not user data. |
| W2 first-time setup | 36:354 | `web/src/features/auth/OnboardingPage.tsx`, `AccountPicker.tsx` | matched | The frame's category chip is 20 wide; it is drawn as the 40 px square icon. The total echoes the typed balances and leaves out the card; accounts are saved on the last step. No phone frame: tiles go two per row. |

## No Figma frame

These use the shared components and tokens, so they follow the design language, but have not been designed. Kept for a later design pass.

- Setup steps 1 (name, currency) and 3 (salary day)
- Sign-in code step
- «قريبًا» pages, signed in and signed out
- «المزيد» page and the avatar menu
- Account detail, card panel, account dialog, balance adjust dialog
- Budgets list, budget detail, budget dialog
- Recurring list, calendar, detail, recurring dialog, pay dialog, suggestions card
- Debts list, debt detail, debt dialog, payment and settle dialogs, selection bar
- People list, person detail, statement and its print view, person and merge dialogs
- Splits list, split builder, split detail, public split page
- Subscription page and card
- Settings page
- Admin console (overview, users, user detail, plans, audit log)
- Refund form, bulk selection bar, category creation inside the record dialog
- Empty, loading and error states

The colours these add on top of the Figma set are the status tints already in the tokens (info, danger, warning).
