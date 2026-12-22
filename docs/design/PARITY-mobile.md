# Mobile design parity

Figma file `DmhNpguH4CWB7jr7Uo1Ak6`. Each screen is compared with its frame
through a 390x844 golden in `mobile/test/goldens/design_*.png`, drawn from
`mobile/test/design_fixtures.dart`.

```sh
cd mobile && flutter test test/goldens/design_golden_test.dart test/goldens/design_auth_golden_test.dart --update-goldens
```

Foundations (19:2) and Components (22:70) drive the theme (`core/theme/`) and
the shared widgets (`core/widgets/`). Money, dates and counts use Western digits.

## Screens

| Screen | Node | Code (`mobile/lib/`) | Status | Remaining differences and why |
|---|---|---|---|---|
| B1 Home | 29:542 | `features/home/presentation/` | Matches | Streak pill says «قريبًا» (no streak data). «تقدر تصرف النهارده» renders `dashboard.safeToSpend` (frame B1 shows no such card; it follows the design language), plus a goals preview card. Extra panels under the design content: recent, upcoming, debts, top categories, current plan. The chart shape follows the data. The chevron by the period title opens «قريبًا» (date filter). |
| B2 Transactions | 29:686 | `features/transactions/presentation/transactions_screen.dart` | Matches | Each day header shows the server's net for the whole day (`days`). Calendar button opens «قريبًا». |
| B3 Transaction detail | 29:815 | `features/transactions/presentation/transaction_detail_screen.dart` | Matches | Account row shows «*** last4» from the response. No automatic-source badge (nothing is captured yet). «النوع» shows the transaction type (there is no need/want field). The original message is «قريبًا». The mock's weekday is not the real one for that date. |
| B4 Add expense | 29:910 | `features/record/presentation/record_sheet.dart` | Matches | Extra «تفاصيل أكتر» link for name and statistics switch. Voice, receipt and message open «قريبًا». |
| B5 Transfer | 29:1024 | `features/record/presentation/transfer_screen.dart` | Matches | «فاضل في … بعد التحويل» sits under the amount and the fee helper names the rate and cap, all from the transfer-fee quote (the balance line hides once the user types their own fee). Extra «تفاصيل أكتر» link for date, note, name and statistics switch. |
| B6 Accounts | 29:1102 | `features/accounts/presentation/accounts_screen.dart` | Matches | No «اتحدّث من رسالة» (no capture source yet). Wallet numbers show as `*** 7710`, not `010 *** 45` (the API stores the last four). Extra «اعرض الحسابات المؤرشفة» checkbox under the groups. |
| B7 Account detail | 29:1209 | `features/accounts/presentation/account_detail_screen.dart` | Matches | The chart shape follows the data. A credit card also shows its statement panel. |
| C1 Budgets | 30:953 | `features/budgets/presentation/budgets_screen.dart` | Matches | «يومي: تقدر تصرف…» comes from `summary.dailyAllowance`. The advisor tip is a «قريبًا» placeholder (AI, later phase). Calendar button goes to obligations. |
| C2 Budget detail | 30:1083 | `features/budgets/presentation/budget_detail_screen.dart` | Matches | History is the API's per-period series, not weekly bars. «أكتر أماكن صرفت فيها» is the budget's transaction list (merchant grouping is not in the API). Archive and delete live in the edit sheet (pencil). |
| C6 Obligations | 30:1470 | `features/recurring/presentation/obligations_screen.dart` | Matches | The «دفعت X من Y» bar comes from `summary.paidThisMonth` over the monthly total. The summary reads «بتدفع كل شهر» (monthly equivalent). Kind chips and the suggestions banner sit under the design content. The mock's weekday is not the real one. |
| C7 Add obligation | 30:1619 | `features/recurring/presentation/recurring_form_screen.dart` | Matches | Segments are centred (the frame left-aligns). Auto-capture toggle is off and opens «قريبًا». The reminder switch off means 0 days. Extra category row under the schedule panel. |
| C3 Plan | 30:1177 | `features/plan/presentation/plan_screen.dart` | Matches | Pillar grid shows four of the five health parts (budget adherence is in the explainer), title reads «أعمدة صحتك المالية» (the API has five). The debts pillar shows months of income (frame: an amount owed to a person). The pay-yourself-first subtitle uses the server's planned savings. Extra sections under the frame: income split, emergency fund, month timeline, insights, shortcuts to goals, budgets and obligations. |
| C4 Goals | 30:1293 | `features/goals/presentation/goals_screen.dart` | Matches | Hero is the first priority goal, else the nearest. The hint wording is built from server fields. Extra under the frame: total savings chart and recent deposits. |
| C5 Goal detail | 30:1384 | `features/goals/presentation/goal_detail_screen.dart` | Matches | «الكل» opens a sheet with every movement (tap one to delete). Edit, archive and delete live in the «…» menu. |
| D1 Debts and people | 31:1328 | `features/debts/presentation/debts_screen.dart` | Matches | Rows say how many open debts each person has (the people list has no last movement). No «جمعية 4 من 10» detail. The advisor tip is a «قريبًا» placeholder. Search is a toggle on the magnifier. |
| D2 Person | 31:1452 | `features/debts/presentation/person_screen.dart` | Matches | History lines show the date and the debt title, not the account («من نقدي»; the statement has no account). No «فلتر» link (no filter in the API). «فكّره» opens «قريبًا». Open debts are listed under the history when there are any. |
| D3 Statement | 31:1568 | `features/debts/presentation/statement_screen.dart` | Matches | «ابعته على واتساب» and «حفظ PDF» open «قريبًا» (no export yet). The header has the download button (opens «قريبًا»). One sheet per currency. The per-currency totals block was dropped. |
| D7 Credit card | 31:1989 | `features/accounts/presentation/account_detail_screen.dart`, `card_summary_panel.dart` | Matches | No «الكشف 8,600» in the due panel (the API has no statement balance). Title is «بطاقاتك» on every card. The header button is «+» (add account). The record, transfer and adjust-balance shortcuts moved to the card's long-press menu. |
| A1 Splash | 25:269 | `core/routing/splash_screen.dart` | Matches | Status bar not drawn. Title spacing within about 1px. |
| A2-A4 Intro slides | 25:318, 25:383, 25:444 | `features/auth/presentation/onboarding/` | Matches | Illustrations are fixed marketing art (their numbers are not account data). Shown once per device (`naseh.onboardingSeen`), then sign-in. The A3 values are drawn left to right as in the frame. |
| A5 Sign-in | 25:473 | `features/auth/presentation/welcome_screen.dart` | Intentional difference | Redesigned at the owner's request, so the layout no longer follows the Figma frame (only its tokens and components do). Calm header with the logo, then an inline phone field with +20 prefix and «ابعتلي كود», an «أو» divider, outlined Google and email buttons, and a password link. Methods follow `GET /auth/providers` and hide when switched off. Light, dark and Google-off goldens: `design_a5_login*.png`. |
| A6 PIN | 25:515 | `features/lock/presentation/pin_setup_screen.dart`, `core/widgets/pin_pad.dart` | Matches | The biometric key is blank during setup (not enabled yet). Back on the first step signs out. |
| A7 Biometric | 26:415 | `features/lock/presentation/biometric_screen.dart` | Close | The second toggle «اخفي الأرصدة…» is left out (no such feature). Content sits about 40px higher for that reason. |
| A8 Salary day | 26:460 | `features/auth/presentation/setup/salary_step.dart` | Close | No salary amount field (the profile has no amount). Title and month note are generic (no date maths on the client). |
| A9 Accounts | 26:531 | `features/auth/presentation/setup/accounts_step.dart` | Close | Banks come from the institutions API, cash last. No «إجمالي فلوسك» total (no client money maths). |
| A10 SMS permission | 26:640 | `features/auth/presentation/setup/sms_step.dart` | Matches | UI only: «اسمح» opens «قريبًا». Meta text scales down slightly because Readex is wider than the frame's font. |
| A11 Plan ready | 26:708 | `features/auth/presentation/setup/ready_step.dart` | Close | No daily allowance number or breakdown (API gap). |
| F4 Split | 33:2254 | `features/splits/presentation/split_detail_screen.dart`, `split_detail_parts.dart` | Close | The frame is the created split. The method tabs are display only (the method is fixed once saved) and show equal and items, not «مبالغ مختلفة». «شامل 12% خدمة» is built from the split's own percents. «ابعت للكل على واتساب» opens «قريبًا». Unpaid rows are tapped to record a payment (hint only, no visible link). Items, regenerate link and delete sit under the link row. The share link shows the real token, not «7KQ2». |
| F6 Settings | 33:2452 | `features/settings/presentation/settings_screen.dart`, `settings_widgets.dart` | Close | No «اخفي الأرصدة» and no Telegram bot rows (no feature). SMS row opens «قريبًا». PIN row is informational. Export and delete account open «قريبًا». Subscription, currency and sign-out rows are extra (no frame); the biometric row shows only when the device has biometrics. |
| F7 Premium | 33:2560 | `features/subscription/presentation/subscription_screen.dart`, `premium_parts.dart` | Close | No «وفّر 37%» or «يعني 50 ج.م في الشهر» (derived client maths), no «استرجاع مشترياتي» (no store billing). The fine print says online payment is coming. Prices and the family size come from the plans API. Header about 7px taller. Paid users get cancel or resume instead of the trial button. |
| D4 Net worth | 31:1635 | `features/networth/presentation/net_worth_screen.dart`, `net_worth_parts.dart` | Close | The hero tabs row is shared with home (`hero_parts.dart`). Bars fill by the server's `shareBp`. The «التزامات وديون عليك» bar opens a sheet with the liabilities. The frame has no range control; the change pill opens one (see below). Chart is the API series. The status bar and the nav are the ones the app draws. |
| D5 Gold | 31:1746 | `features/gold/presentation/gold_screen.dart`, `gold_parts.dart` | Close | «سعر الجنيه» and «مشترياتك» appear only when the API returns them; the frame has neither. Without a price the hero reads «قيمة دهبك» and says the value is at purchase price. |
| D6 Investments | 31:1854 | `features/investments/presentation/investments_screen.dart` | Close | The frame draws a bank and a house icon on the two stocks and a «+» before «27% سنوي»; the app draws the stock icon on every stock and shows the yearly rate without a plus. The summary comes from the server per tab. A badge is hidden when `dayChangeBp` is null. |

Goldens do not draw the phone status bar.

## Entry points the design does not show

| Feature | Where it is reached |
|---|---|
| Settings | Avatar on the home header |
| Subscription | Current-plan card at the bottom of home; settings; plan-limit messages |
| Plan | «الخطة» tab; gear opens plan settings |
| Budgets | Shortcut on the plan tab (`/planning/budgets`); budgets card on home |
| Goals | Shortcut on the plan tab (`/planning/goals`); goals card on home; goal detail at `/goals/:id` |
| Obligations (recurring payments) | Calendar button on budgets; upcoming panel on home |
| Debts and people | Debts card on home |
| Bill splits | «فواتير متقسمة» link under the debts list; «قسّمها» on an expense |
| Accounts | «عرض الكل» on the home accounts row |
| Archive or delete an account | «…» on account detail |
| Net worth | «صافي الثروة» tab in the home hero (`/planning/net-worth`); «+ أصل» and the asset rows on it |
| Investments | A stocks or certificates row on net worth, and the plan tab's «الخطة» nav stays selected (`/planning/investments`) |
| Gold | The gold row on net worth (`/gold`) |

## No Figma frame

These have no frame of their own. They were restyled to the Components page
and the rhythm of B1, B4, C7 and D2, and each is drawn at 390x844 in
`mobile/test/goldens/design_x_*.png` (`design_extra_golden_test.dart`, with
fixtures shaped like the frames'). Regenerate with:

```sh
cd mobile && flutter test test/goldens/design_extra_golden_test.dart --update-goldens
```

- Phone, code, PIN lock, and the name and currency step that opens setup (before A8)
- «قريبًا» screen, including the «ناصح» tab
- Budget sheet
- Recurring detail, pay sheet, category and reminder pickers
- Debt detail, debt, payment, settle and person sheets, person picker. The old multi-select «سدد المحدد» on the debts list was dropped; settling is per person or per debt
- Splits list, split builder
- Currency picker in settings, the current-plan card on home
- Account sheet, adjust-balance dialog, account actions sheet, account picker, the shortcuts row on a credit card
- Transaction filter sheet, refund sheet, the edit form of a transaction or transfer
- Extra home panels and the empty home
- Delete and confirm dialogs, snack bars, date pickers

What was made consistent (shared pieces in `core/widgets/sheet_parts.dart`,
`naseh_chip.dart` and the theme):

- Main action of every form and sheet is the ink button with a check (`SubmitButton`), as in B4 and C7; empty-state buttons are ink too. Green stays for the premium trial and the statement share.
- `SheetHeader`: title, optional line, round soft close button (replaces the bare icon button).
- `showNasehConfirm`: one dialog (radius 24, ink title, danger and secondary buttons) for every delete or confirm; the adjust-balance dialog uses the same layout.
- `NasehSegments` (now with `enabled`) replaces the Material segmented buttons; `NasehChip` replaces filter and choice chips (category, account kind, assignees), so chips are white with a hairline and ink when selected.
- `NasehDropdown` (soft field, Lucide chevron, rounded menu) and `FieldIcon` (20px icon centred in the field) replace default dropdowns and oversized field icons.
- `SwitchRow` uses the design's 46x28 toggle instead of the Material switch.
- Theme: slider (brand track, 22px thumb), snack bar without elevation, loading spinner sized 28, error state with the alert circle and a retry button (`AsyncBody`).
- The currency picker has a sheet header; the type filter sheet is full width.

Still plain: date pickers are the Material picker themed by `datePickerTheme`
(radius 24, white); the account and person pickers are simple lists.

Planning (phase 5), drawn in `design_x_*.png` by
`design_plan_extra_golden_test.dart`: new and edit goal sheet, deposit and
withdraw sheets, goal menu, all-contributions sheet, empty goals, plan settings
sheet, health explainer, emergency fund, buckets, timeline and insights on the
plan tab, home safe-to-spend card (ok and over) and goals card. C3, C4 and C5
goldens live in `design_plan_golden_test.dart`. Regenerate with:

```sh
cd mobile && flutter test test/goldens/design_plan_golden_test.dart test/goldens/design_plan_extra_golden_test.dart --update-goldens
```

## Phase 6, added without a Figma frame

Drawn in `mobile/test/goldens/design_x_*.png` (`design_wealth_extra_golden_test.dart`) in the style of the sheets above, from `mobile/test/wealth_fixtures.dart`. Regenerate with:

```sh
cd mobile && flutter test test/goldens/design_wealth_golden_test.dart test/goldens/design_wealth_extra_golden_test.dart --update-goldens
```

| Name | Route or entry | Why |
|---|---|---|
| Range sheet | Tap the change pill on net worth | The API takes a range (1m, 3m, 6m, 1y, all); the frame fixes it at 3 months |
| Liabilities sheet | «التزامات وديون عليك» bar on net worth | The frame shows only the total |
| Real estate and other assets sheet | Net worth row for manual assets | These classes have no list frame |
| Add asset: kind picker | «+ أصل» on net worth, «+» on investments, «اشتريت دهب» on gold | Needed to add any holding |
| Holding form (add and edit) | From the kind picker, or «تعديل» on a holding | Gold, stock, crypto, certificate, real estate and other each have their own fields |
| Holding detail sheet | Tap any holding row | Figures, certificate facts, trades and the close, edit, alert and delete actions |
| Trade sheet (buy and sell) | «بيع» and «اشتريت دهب» on gold, buy and sell on a holding | Sends exactly one of total or unit price. `TradeForm.accountId` is ready for the optional account picker; `toTradeBody` sends it only when set, and no field is shown until the OpenAPI contract has it |
| Price alert sheet | Bell on gold, an alert row, or «نبّهني» on a holding | Create, edit and delete; the 20-alert limit and already-met targets show the server's message |
| Holdings limit sheet | Adding a sixth holding on the free plan | Upsell that leads to `/subscription` |
| Gold pound row, purchases list, no-price and old-price notes, fired alert | Gold screen | States the frame does not show |
| Fixed monthly income bar | Certificates tab on investments | Server's `monthlyFixedIncome` |
| Empty, loading and error states | All three screens | Each has a retry |

## Tokens

Added in `core/theme/naseh_design.dart`, not in the generated tokens when the
screens were built:

- Category colours: food `F97316`, transport `B45309`, shopping `DB2777` on
  `FCE7F3`, bills `7C3AED` on `EDE9FE`, fun `0284C7` on `E0F2FE`
- Sheet scrim `05130A` at 50%, navigation shadow
- Radii for small buttons (10), fields (14), tiles (16) and dialogs (24)

`shared/tokens/tokens.json` has since gained matching colour and radius tokens
from separate work; `naseh_design.dart` can alias them once that is committed.

## API gaps

Fields the design shows that the API does not return, left out rather than computed on the client:

- Budget summary: weekly breakdown, merchant grouping
- People list: last movement and instalment progress
- Statement entries: the account used
- Credit card: statement balance
- Profile: salary amount (A8), total balance of chosen accounts (A9), daily allowance and plan breakdown (A11)
- Plan: debt amount and person on the debts pillar, savings amount for pay-yourself-first when it is not selected
- Home: streak count
- Settings: hide-balances preference, Telegram bot link state
- Plans: discount percent and per-month price of the yearly plan (F7)
- Split: «مبالغ مختلفة» method, short share code
- Investments: no stock catalog (names come from the price list or what the user types); no single donut for stocks plus crypto, so none is drawn and the client adds nothing
- Net worth: no range tabs in the frame; `POST /holdings/:id/buy|sell` has no account to pay from yet

## Shared behaviour added in batch 2

- `MoneyText(signed: true)` lays the sign out on the far side of the number, as the frames do; an explicit colour overrides the green for positive amounts.
- `NasehAppBar(balanced: false)` centres the title in the room beside the back button (C7).

## Shared behaviour added in batch 3

- `BrandGradientBox(angle)` paints the brand gradient at a CSS angle (second stop at 71.4%); `LogoMark(onBrand: true)` is the white tile used on it.
- `NasehAppBar(onBack:)` replaces going back; `MoneyText(gap:)` sets the number to currency space.
- `PinPad` and `PinDots` follow A6; `SoonFeature.open(context)` shows «قريبًا» outside the signed-in router (sign-in and setup).
- Setup is a wizard: name and currency, then salary day, accounts, SMS, ready. Accounts are created at the accounts step.

## Later-phase frames (not built)

| Frame | Node | What it is |
|---|---|---|
| F1 | 33:1929 | Daily review: streak, 3 transactions to confirm, forgotten-item chips |
| F2 | 33:2067 | Notifications list (budget, auto-captured, gold, bills, debts) |
| F3 | 33:2152 | Family: shared household budget and members with limits, invite link |
| F5 | 33:2340 | Tasks and reminders (next date, to-do list) |
| F8 | 33:2640 | Home-screen and lock-screen widgets (Android and iOS) |
| E1 | 32:1645 | «اسأل ناصح» chat advisor |
| E2 | 32:1755 | Voice entry: transcript and parsed transactions |
| E3 | 32:1879 | Receipt camera scan |
| E4 | 32:1943 | Receipt result with line items |
| E5 | 32:2025 | Review of auto-captured SMS transactions |
| E6 | 32:2152 | Bank statement import (PDF or Excel) |
| E7 | 32:2239 | Telegram bot linking with one-time code |
