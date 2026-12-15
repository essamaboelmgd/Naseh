import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/lib/api/client';
import { TransactionDays } from './TransactionDays';

const transaction = (id: string, occurredAt: string, amount: number) =>
  ({
    id,
    type: 'EXPENSE',
    amount,
    fee: 0,
    refundedAmount: 0,
    currency: 'EGP',
    title: id,
    occurredAt,
    category: null,
    account: {
      id: 'a',
      name: 'نقدي',
      kind: 'CASH',
      institution: null,
      numberLast4: null,
      currency: 'EGP',
    },
    toAccount: null,
  }) as unknown as Transaction;

describe('TransactionDays', () => {
  it('puts the server day total beside each day heading', () => {
    render(
      <TransactionDays
        items={[
          transaction('بنزين', '2026-12-10T09:00:00.000Z', 35_000),
          transaction('مرتب', '2026-12-09T09:00:00.000Z', 1_200_000),
        ]}
        days={[
          { date: '2026-12-10', income: 0, spending: 53_500, net: -53_500 },
          { date: '2026-12-09', income: 1_150_000, spending: 0, net: 1_150_000 },
        ]}
        openId={null}
        onOpen={() => undefined}
        picked={null}
        onPick={() => undefined}
      />,
    );
    const nets = screen.getAllByTestId('day-net');
    expect(nets.map((node) => node.textContent)).toEqual(['− 535 ج.م', '+ 11,500 ج.م']);
  });

  it('shows a day without a total when the server sent none for it', () => {
    render(
      <TransactionDays
        items={[transaction('بنزين', '2026-12-10T09:00:00.000Z', 35_000)]}
        days={[]}
        openId={null}
        onOpen={() => undefined}
        picked={null}
        onPick={() => undefined}
      />,
    );
    expect(screen.queryByTestId('day-net')).not.toBeInTheDocument();
  });
});
