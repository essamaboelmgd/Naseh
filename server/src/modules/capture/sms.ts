import { createHash } from 'node:crypto';
import { MAX_AMOUNT } from '../../lib/money.js';
import type { z } from 'zod';
import type { smsPreviewBody } from './capture.schemas.js';

const debit =
  /\b(?:charged|debited|withdrawn|purchase(?:d)?|paid)\b|(?:تم\s*(?:خصم|سحب)|عملية\s*شراء|تم\s*دفع)/i;
const credit =
  /\b(?:credited|deposited|received)\b|(?:تم\s*(?:إيداع|ايداع|استلام)|تمت\s*إضافة|تحويل\s*لحسابك)/i;
const currency = '(?:EGP|جنيه(?:\\s*مصري)?|ج\\.?\\s*م\\.?)';
const number = '(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d{1,2})?';
const monetary = new RegExp(
  `(?<![A-Za-z])${currency}\\s*(${number})(?![\\d,]|\\.\\d)|(?<![\\d.,+\\-])(${number})\\s*${currency}(?![A-Za-z])`,
  'gi',
);

function normalize(text: string) {
  return text
    .normalize('NFKC')
    .replace(/[٠-٩۰-۹]/g, (digit) =>
      String(
        '٠١٢٣٤٥٦٧٨٩'.indexOf(digit) >= 0
          ? '٠١٢٣٤٥٦٧٨٩'.indexOf(digit)
          : '۰۱۲۳۴۵۶۷۸۹'.indexOf(digit),
      ),
    )
    .replace(/٬/g, ',')
    .replace(/٫/g, '.');
}

/** Produces a suggestion only when one EGP amount and one direction are explicit. */
export function previewSms(input: z.output<typeof smsPreviewBody>) {
  const text = normalize(input.text);
  if (
    /\b(?:declined|failed|reversed|refund(?:ed)?|cancelled|canceled)\b|(?:فشل|مرفوض|إلغاء|الغاء|استرداد)/i.test(
      text,
    )
  ) {
    return { candidate: null, reason: 'UNRECOGNIZED' as const };
  }
  const isDebit = debit.test(text);
  const isCredit = credit.test(text);
  const amounts = [...text.matchAll(monetary)];
  if ((isDebit && isCredit) || amounts.length > 1) {
    return { candidate: null, reason: 'AMBIGUOUS' as const };
  }
  if ((!isDebit && !isCredit) || amounts.length !== 1) {
    return { candidate: null, reason: 'UNRECOGNIZED' as const };
  }
  const value = (amounts[0]?.[1] ?? amounts[0]?.[2] ?? '').replace(/,/g, '');
  const [whole = '0', fraction = ''] = value.split('.');
  const amount = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  if (amount <= 0n || amount > BigInt(MAX_AMOUNT)) {
    return { candidate: null, reason: 'UNRECOGNIZED' as const };
  }
  const sender = input.sender.trim();
  const occurredAt = new Date(input.receivedAt).toISOString();
  const fingerprint = createHash('sha256')
    .update(JSON.stringify([sender.toLowerCase(), occurredAt, text]))
    .digest('hex');
  return {
    candidate: {
      source: 'SMS' as const,
      type: isDebit ? ('EXPENSE' as const) : ('INCOME' as const),
      amount: Number(amount),
      currency: 'EGP',
      occurredAt,
      sender,
      externalId: `sms:${fingerprint}`,
    },
    reason: null,
  };
}
