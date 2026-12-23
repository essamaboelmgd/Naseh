import { createHash } from 'node:crypto';
import { MAX_AMOUNT } from '../../lib/money.js';
import type { z } from 'zod';
import type { smsPreviewBody } from './capture.schemas.js';

const failed =
  /\b(?:declined|failed|reversed|refund(?:ed)?|cancelled|canceled)\b|(?:فشل|مرفوض|إلغاء|الغاء|استرداد)/i;
const debit =
  /\b(?:charged|debited|withdrawn|purchase(?:d)?|paid|sent|transferred\s+to)\b|(?:تم\s*(?:خصم|سحب)|عملية\s*شراء|تم\s*دفع|تحويل\s*صادر|تم\s*تحويل\s*(?:مبلغ\s*)?[^.،]*?\s(?:إلى|الى)\s)/i;
const credit =
  /\b(?:credited|deposited|received)\b|(?:تم\s*(?:إيداع|ايداع|استلام)|تمت?\s*(?:إضافة|اضافة)|تحويل\s*(?:لحسابك|وارد))/i;
const currency = '(?:EGP|LE|جنيه(?:\\s*مصري)?|ج\\.?\\s*م\\.?)';
const number = '(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d{1,2})?';
const monetary = new RegExp(
  `(?<![A-Za-z])${currency}\\s*:?\\s*(${number})(?![\\d,]|\\.\\d)|(?<![\\d.,+\\-])(${number})\\s*${currency}(?![A-Za-z])`,
  'gi',
);
/** Words that put the amount after them as the account balance, not the transaction. */
const balanceLabel =
  /(?:رصيدك|الرصيد|رصيد\s*حسابك|\bavl\.?\s*bal\b|\bavailable\s*balance\b|\bbalance\b|\bbal\b)[^\d]*$/i;
/** How far back from an amount a balance label may sit. */
const BALANCE_LABEL_REACH = 30;
const counterpartyPattern =
  /(?<!\p{L})(?:بواسطة|من|from|by|at|لدى|لدي)\s+(.{2,60}?)(?=\s+(?:(?:ال)?رصيد\S*|في|يوم|بتاريخ|on|avl|available|balance|ref|رقم)(?:\s|$)|[.,،\n:]|\s\d{1,2}[/-]|$)/iu;
const notCounterparty = /^(?:حساب|بطاق|your|account|card|ال?محفظ)/i;
const MAX_COUNTERPARTY = 40;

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

function piastres(match: RegExpMatchArray) {
  const value = (match[1] ?? match[2] ?? '').replace(/,/g, '');
  const [whole = '0', fraction = ''] = value.split('.');
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
}

/** Splits amounts into the ones a balance label introduces and the rest. */
function classify(text: string) {
  const balances: bigint[] = [];
  const amounts: bigint[] = [];
  let previousEnd = 0;
  for (const match of text.matchAll(monetary)) {
    const start = match.index;
    const lead = text.slice(Math.max(previousEnd, start - BALANCE_LABEL_REACH), start);
    (balanceLabel.test(lead) ? balances : amounts).push(piastres(match));
    previousEnd = start + match[0].length;
  }
  return { balances, amounts };
}

function counterpartyOf(text: string) {
  const name = counterpartyPattern.exec(text)?.[1]?.trim();
  if (!name || notCounterparty.test(name) || /^[\d\s,.]+$/.test(name)) return null;
  return name.slice(0, MAX_COUNTERPARTY);
}

export function smsMessageFingerprint(sender: string, receivedAt: string, text: string) {
  return createHash('sha256')
    .update(
      JSON.stringify([
        sender.trim().toLowerCase(),
        new Date(receivedAt).toISOString(),
        normalize(text),
      ]),
    )
    .digest('hex');
}

const none = (reason: 'UNRECOGNIZED' | 'AMBIGUOUS') => ({
  candidate: null,
  reason,
  balanceAfter: null,
  counterparty: null,
});

/**
 * Produces a suggestion only when one EGP transaction amount and one direction are
 * explicit. An amount introduced by a balance label is the balance after, not a
 * second transaction.
 */
export function previewSms(input: z.output<typeof smsPreviewBody>) {
  const text = normalize(input.text);
  if (failed.test(text)) return none('UNRECOGNIZED');
  const isDebit = debit.test(text);
  const isCredit = credit.test(text);
  const { balances, amounts } = classify(text);
  if ((isDebit && isCredit) || amounts.length > 1) return none('AMBIGUOUS');
  if ((!isDebit && !isCredit) || amounts.length !== 1) return none('UNRECOGNIZED');
  const amount = amounts[0] ?? 0n;
  if (amount <= 0n || amount > BigInt(MAX_AMOUNT)) return none('UNRECOGNIZED');
  const sender = input.sender.trim();
  const occurredAt = new Date(input.receivedAt).toISOString();
  const balance = balances[0];
  return {
    candidate: {
      source: 'SMS' as const,
      type: isDebit ? ('EXPENSE' as const) : ('INCOME' as const),
      amount: Number(amount),
      currency: 'EGP',
      occurredAt,
      sender,
      externalId: `sms:${smsMessageFingerprint(sender, occurredAt, input.text)}`,
    },
    reason: null,
    balanceAfter: balance !== undefined && balance <= BigInt(MAX_AMOUNT) ? Number(balance) : null,
    counterparty: counterpartyOf(text),
  };
}
