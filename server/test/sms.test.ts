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
    ['Your card was charged EGP 50. Balance EGP 100', 'AMBIGUOUS'],
    ['Payment received and debited EGP 50', 'AMBIGUOUS'],
    ['Your OTP is 123456', 'UNRECOGNIZED'],
  ])('rejects uncertain or failed messages from %s', (text, reason) => {
    expect(previewSms({ ...input, text })).toEqual({ candidate: null, reason });
  });
});
