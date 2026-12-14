# Naseh (ناصح): product context

> Written without an interview. Everything here comes from what the user and Claude agreed during the design sessions (Dec 2026). Lines marked *(assumption)* are inferred and still need the user to confirm them.

## What it is
Naseh is a personal finance advisor for people in Egypt. It records expenses automatically, from bank and wallet SMS and notifications, by voice, and from receipts. It plans the month starting on payday, and tells you each day how much you can safely spend. It talks in Egyptian Arabic, in the app and on a Telegram bot. It runs on Android, iOS and the web.

It combines everything the current Naseh app does with everything the competitor MoneyLoop (moneyloop.co) does. See FEATURES_COMPARISON.md.

## Who uses it
Salaried Egyptians, from their 20s to their 40s:
- They are paid monthly.
- They keep money in several places: a bank (CIB, NBE), InstaPay, Vodafone Cash, cash, and sometimes gold or certificates.
- They are on the phone most of the time, often on the move. *(assumption)*
- They check the app several times a day, in short sessions: log something, check what they can spend, then leave.

## Voice
- Egyptian colloquial Arabic, warm and direct, like a sensible friend. Never banking jargon.
- Numbers use Western digits.
- Cash is called «نقدي».
- Errors name the problem and the fix.

## Surfaces and modes
- **Mobile app and logged-in web app:** Operate mode. Restrained, familiar, fast to scan, built for one hand on mobile.
- **Marketing landing page:** Persuade mode.

## Visual world (approved 2026-12-08)
- **Direction:** D1 Fresh Mint, modelled on MoneyLoop.
  - A colored hero block holding the main number and a chart, with a white sheet over it.
  - Light canvas #F3F5F4, white cards with 1px borders, black pill CTAs.
- **Brand gradient:** #22D493 → #0BA566. Gold accent #FFC53D.
- **Logo:** «اتسجلت ✓ Check Nun». The «ن» ends in a check mark and its dot is gold.
- **Type:** Readex Pro for all UI. Rubik Bold is used only for the «ناصح» wordmark.
- **Source of truth:** Figma file DmhNpguH4CWB7jr7Uo1Ak6, pages «00 · Foundations» and «01 · Components». All colors are variables and all type is text styles.

## Constraints
- RTL first.
- Accessibility: WCAG AA contrast, and touch targets of at least 44pt.
- iOS cannot read SMS. Auto-capture there goes through Shortcuts.
- Premium is sold through in-app purchase on mobile and Paymob on the web.
