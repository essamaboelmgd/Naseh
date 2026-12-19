import { MAX_AMOUNT } from '../../lib/money.js';

/** Accept a title, an amount in pounds, and the exact account name. */
export function parseTelegramExpense(text: string) {
  const normalized = text
    .replace(/[٠-٩۰-۹]/g, (digit) =>
      String(
        '٠١٢٣٤٥٦٧٨٩'.includes(digit) ? '٠١٢٣٤٥٦٧٨٩'.indexOf(digit) : '۰۱۲۳۴۵۶۷۸۹'.indexOf(digit),
      ),
    )
    .replace(/٫/g, '.');
  const match = /^(.{1,60}?)\s+(\d{1,11})(?:\.(\d{1,2}))?\s+(.{1,80})$/.exec(normalized);
  const [, title, whole, fraction, account] = match ?? [];
  if (!title?.trim() || !whole || !account?.trim()) return null;
  const amount = BigInt(whole) * 100n + BigInt((fraction ?? '').padEnd(2, '0'));
  if (amount <= 0n || amount > BigInt(MAX_AMOUNT)) return null;
  return { title: title.trim(), amount, accountName: account.trim() };
}
