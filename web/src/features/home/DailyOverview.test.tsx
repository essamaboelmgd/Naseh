import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { setBalancesHidden } from '@/features/settings/preferences';
import { choose } from '@/test/choose';
import { DailyOverview } from './DailyOverview';

const daily = [
  {
    date: '2026-12-01',
    income: 10000,
    spending: 2000,
    dayIncome: 10000,
    daySpending: 2000,
    dayNet: 8000,
  },
  {
    date: '2026-12-02',
    income: 15000,
    spending: 9000,
    dayIncome: 5000,
    daySpending: 7000,
    dayNet: -2000,
  },
];

afterEach(() => setBalancesHidden(false));

describe('DailyOverview', () => {
  it('shows the API daily amounts and signed net for the selected date', () => {
    render(<DailyOverview daily={daily} currency="EGP" />);
    fireEvent.click(screen.getByText('تفاصيل يوم بيوم'));
    expect(screen.getByText('50')).toBeInTheDocument();
    expect(screen.getByText('70')).toBeInTheDocument();
    expect(screen.getByText('−20')).toBeInTheDocument();
    choose(screen.getByRole('combobox'), /^1 ديسمبر/);
    expect(screen.getByText('100')).toBeInTheDocument();
    expect(screen.getByText('20')).toBeInTheDocument();
    expect(screen.getByText('+80')).toBeInTheDocument();
  });

  it('omits details when balances are hidden or no data exists', () => {
    setBalancesHidden(true);
    const { rerender } = render(<DailyOverview daily={daily} currency="EGP" />);
    expect(screen.queryByText('تفاصيل يوم بيوم')).not.toBeInTheDocument();
    setBalancesHidden(false);
    rerender(<DailyOverview daily={[]} currency="EGP" />);
    expect(screen.queryByText('تفاصيل يوم بيوم')).not.toBeInTheDocument();
  });
});
