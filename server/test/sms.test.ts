import { describe, expect, it } from 'vitest';
import { previewSms } from '../src/modules/capture/sms.js';

const input = { sender: 'CIB', receivedAt: '2026-12-19T10:00:00Z' };

describe('bank message preview', () => {
  it.each([
    ['Your card was charged EGP 640.50 at POS. Avl limit 31,400.', 'EXPENSE', 64050],
    ['تم خصم ١٬٢٣٤٫٥٠ جنيه من حسابك', 'EXPENSE', 123450],
    ['تم استلام مبلغ ٣٠٠ جنيه مصري من 0128xxxx77', 'INCOME', 30000],
    ['Your account was credited EGP 0.01', 'INCOME', 1],
  ])('suggests an explicit amount from %s', (text, type, amount) => {
    const result = previewSms({ ...input, text });
    expect(result.reason).toBeNull();
    expect(result.candidate).toMatchObject({ source: 'SMS', type, amount, currency: 'EGP' });
    expect(result.candidate?.externalId).toBe(previewSms({ ...input, text }).candidate?.externalId);
  });

  it.each([
    ['Your purchase of EGP 50 was declined', 'UNRECOGNIZED'],
    ['Your card was charged EGP 12.345', 'UNRECOGNIZED'],
    ['Your card was charged EGP 12,34', 'UNRECOGNIZED'],
    ['Your card was charged EGP 50 and EGP 100', 'AMBIGUOUS'],
    ['Payment received and debited EGP 50', 'AMBIGUOUS'],
    ['Your OTP is 123456', 'UNRECOGNIZED'],
  ])('rejects uncertain or failed messages from %s', (text, reason) => {
    expect(previewSms({ ...input, text })).toEqual({
      candidate: null,
      reason,
      balanceAfter: null,
      counterparty: null,
    });
  });

  it.each([
    [
      'incoming transfer',
      'تم استلام تحويل بمبلغ 1,500.00 جنيه من أحمد م. إلى حسابك',
      'INCOME',
      150000,
      null,
      'أحمد م',
    ],
    [
      'credit by a payer with the balance after',
      'تم إضافة مبلغ 1,500.00 جنيه لحسابك رقم ***1234 بواسطة أحمد محمد رصيدك الحالي 12,340.50 جنيه',
      'INCOME',
      150000,
      1234050,
      'أحمد محمد',
    ],
    [
      'debit card purchase',
      'Debit card purchase of EGP 245.75 at CITY MARKET on 21/12. Avl Bal EGP 8,120.00',
      'EXPENSE',
      24575,
      812000,
      'CITY MARKET',
    ],
    [
      'card purchase in Arabic with available balance',
      'عملية شراء بمبلغ 320 جنيه لدى صيدلية النور. الرصيد المتاح 4,500 جنيه',
      'EXPENSE',
      32000,
      450000,
      'صيدلية النور',
    ],
    [
      'InstaPay received',
      'InstaPay: You have received EGP 750.00 from MONA A. Your available balance is EGP 2,750.00',
      'INCOME',
      75000,
      275000,
      'MONA A',
    ],
    [
      'InstaPay sent',
      'تم تحويل مبلغ 200 جنيه إلى mona@instapay بنجاح. رصيد حسابك 1,050.25 جنيه',
      'EXPENSE',
      20000,
      105025,
      null,
    ],
    [
      'withdrawal with the balance first',
      'رصيدك 9,000 جنيه بعد سحب نقدي. تم سحب 1,000 جنيه من حسابك',
      'EXPENSE',
      100000,
      900000,
      null,
    ],
    [
      'English balance wording',
      'Your account was debited EGP 50. Balance EGP 100',
      'EXPENSE',
      5000,
      10000,
      null,
    ],
  ])('reads a %s message', (_, text, type, amount, balanceAfter, counterparty) => {
    const result = previewSms({ ...input, text });
    expect(result.reason).toBeNull();
    expect(result.candidate).toMatchObject({ type, amount, currency: 'EGP' });
    expect(result.balanceAfter).toBe(balanceAfter);
    if (counterparty !== null) expect(result.counterparty).toBe(counterparty);
  });
});
