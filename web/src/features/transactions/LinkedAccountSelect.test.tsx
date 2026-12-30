import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Account } from '@/lib/api/client';
import { setBalancesHidden } from '@/features/settings/preferences';
import { choose } from '@/test/choose';
import { LinkedAccountSelect } from './LinkedAccountSelect';

const accounts = [{ id: 'bank', name: 'Bank', balance: 123400, currency: 'EGP' }] as Account[];
const methods = [
  { id: 'insta', accountId: 'bank', name: 'InstaPay', institution: null },
  { id: 'other', accountId: 'missing', name: 'Unavailable', institution: null },
];

afterEach(() => setBalancesHidden(false));

describe('linked account selection', () => {
  it('maps a payment method to its bank account and does not repeat the balance', () => {
    const change = vi.fn();
    render(
      <LinkedAccountSelect
        label="من حساب"
        accounts={accounts}
        methods={methods}
        value="bank"
        onChange={change}
      />,
    );
    const select = screen.getByRole('combobox');
    fireEvent.click(select);
    expect(screen.queryByText(/Unavailable/)).not.toBeInTheDocument();
    expect(screen.getAllByRole('option', { name: /1,234/ })).toHaveLength(1);
    fireEvent.click(screen.getByRole('option', { name: 'InstaPay · Bank' }));
    expect(change).toHaveBeenLastCalledWith('bank');
    expect(select).toHaveTextContent('InstaPay · Bank');
    choose(select, /^Bank/);
    expect(select).toHaveTextContent('1,234');
  });

  it('respects hidden balances', () => {
    setBalancesHidden(true);
    render(
      <LinkedAccountSelect
        label="من حساب"
        accounts={accounts}
        methods={methods}
        value="bank"
        onChange={vi.fn()}
      />,
    );
    expect(screen.queryByText(/1,234/)).not.toBeInTheDocument();
    expect(screen.getByText(/••••/)).toBeInTheDocument();
  });
});
