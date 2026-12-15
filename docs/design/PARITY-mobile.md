# Mobile design parity

Figma file `DmhNpguH4CWB7jr7Uo1Ak6`. Each screen is compared with its frame
through a 390x844 golden in `mobile/test/goldens/design_*.png`, drawn from
`mobile/test/design_fixtures.dart`.

```sh
cd mobile && flutter test test/goldens/design_golden_test.dart --update-goldens
```

Foundations (19:2) and Components (22:70) drive the theme (`core/theme/`) and
the shared widgets (`core/widgets/`). Money, dates and counts use Western digits.

## Screens

| Screen | Node | Code (`mobile/lib/`) | Status | Remaining differences and why |
|---|---|---|---|---|
| B1 Home | 29:542 | `features/home/presentation/` | Matches | Streak pill says «قريبًا» (no streak data). «تقدر تصرف النهارده» has no number (the server has none yet). Extra panels under the design content: recent, upcoming, debts, top categories, current plan. The chart shape follows the data. The chevron by the period title opens «قريبًا» (date filter). |
| B2 Transactions | 29:686 | `features/transactions/presentation/transactions_screen.dart` | Matches | No net total beside each day (the API returns none, and clients do no money math). Calendar button opens «قريبًا». |
| B3 Transaction detail | 29:815 | `features/transactions/presentation/transaction_detail_screen.dart` | Matches | Account row has no last four digits (not in the response). No automatic-source badge (nothing is captured yet). «النوع» shows the transaction type (there is no need/want field). The original message is «قريبًا». The mock's weekday is not the real one for that date. |
| B4 Add expense | 29:910 | `features/record/presentation/record_sheet.dart` | Matches | Extra «تفاصيل أكتر» link for name and statistics switch. Voice, receipt and message open «قريبًا». |
| B5 Transfer | 29:1024 | `features/record/presentation/transfer_screen.dart` | Matches | No «فاضل في إنستاباي بعد التحويل» line (balance math is the server's). The fee helper names no rate or cap (the API returns neither). Extra «تفاصيل أكتر» link for date, note, name and statistics switch. |
| B6 Accounts | 29:1102 | `features/accounts/presentation/accounts_screen.dart` | Matches | No «اتحدّث من رسالة» (no capture source yet). Wallet numbers show as `*** 7710`, not `010 *** 45` (the API stores the last four). Extra «اعرض الحسابات المؤرشفة» checkbox under the groups. |
| B7 Account detail | 29:1209 | `features/accounts/presentation/account_detail_screen.dart` | Matches | The chart shape follows the data. A credit card also shows its statement panel. |

Goldens do not draw the phone status bar.

## Entry points the design does not show

| Feature | Where it is reached |
|---|---|
| Settings | Avatar on the home header |
| Subscription | Current-plan card at the bottom of home; settings; plan-limit messages |
| Budgets, recurring payments, debts | «الخطة» tab; their home panels |
| Bill splits | Icon on the debts tab header; «قسّمها» on an expense |
| Accounts | «عرض الكل» on the home accounts row |
| Archive or delete an account | «…» on account detail |

## No Figma frame

These inherit the shared card, sheet, dialog, button, field, chip and pill
styles, but have no frame of their own. They need a design pass.

- Welcome, phone, code, name, PIN setup, PIN lock, biometric prompt sheet
- «قريبًا» screen, including the «ناصح» tab
- «الخطة» hub: budgets, recurring and debts tabs
- Budget detail and budget sheet
- Recurring detail, recurring sheet, pay sheet
- Debt detail, person screen, statement, debt, payment, settle and person sheets, person picker
- Splits list, split detail, split builder
- Settings and its pickers
- Subscription screen and plan cards
- Account sheet, adjust-balance dialog, account actions sheet, account picker, credit-card panel
- Transaction filter sheet, refund sheet, the edit form of a transaction or transfer
- Extra home panels and the empty home
- Delete and confirm dialogs, snack bars, date pickers

## Tokens

Added in `core/theme/naseh_design.dart`, not in the generated tokens when the
screens were built:

- Category colours: food `F97316`, transport `B45309`, shopping `DB2777` on
  `FCE7F3`, bills `7C3AED` on `EDE9FE`, fun `0284C7` on `E0F2FE`
- Sheet scrim `05130A` at 50%, navigation shadow
- Radii for small buttons (10), fields (14), tiles (16) and dialogs (24)

`shared/tokens/tokens.json` has since gained matching colour and radius tokens
from separate work; `naseh_design.dart` can alias them once that is committed.
