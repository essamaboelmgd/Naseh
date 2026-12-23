import { describe, expect, it } from 'vitest';
import { proposalTime, providerReplySchema } from './assistant.schemas.js';

const now = new Date('2026-12-23T08:30:00.000Z');

describe('proposalTime', () => {
  it('keeps a full timestamp as sent', () => {
    expect(proposalTime('2026-12-20T10:00:00.000Z', now)).toBe('2026-12-20T10:00:00.000Z');
  });

  it('turns today into now and another day into its noon in Cairo', () => {
    expect(proposalTime('2026-12-23', now)).toBe(now.toISOString());
    expect(proposalTime('2026-12-21', now)).toBe('2026-12-21T10:00:00.000Z');
  });

  it('accepts a bare day from the model but nothing looser', () => {
    const reply = (occurredAt: string) =>
      providerReplySchema.safeParse({
        reply: 'ok',
        transaction: {
          type: 'EXPENSE',
          accountId: '11111111-1111-4111-8111-111111111111',
          categoryId: '22222222-2222-4222-8222-222222222222',
          amount: 12_000,
          currency: 'EGP',
          title: 'أكل',
          occurredAt,
        },
      }).success;
    expect(reply('2026-12-23')).toBe(true);
    expect(reply('yesterday')).toBe(false);
  });
});
