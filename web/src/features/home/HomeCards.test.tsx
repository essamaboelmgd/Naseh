import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { aGoal } from '@/features/goals/goal-fixtures';
import type { SafeToSpend } from '@/lib/api/client';
import { GoalsCard } from './GoalsCard';
import { SafeToSpendCard } from './SafeToSpendCard';

const safe = (overrides: Partial<SafeToSpend> = {}): SafeToSpend => ({
  currency: 'EGP',
  period: { start: '2026-11-25', end: '2026-12-24', salaryDay: 25, daysLeft: 10 },
  availableToday: 42_000,
  dailyAllowance: 60_000,
  spentToday: 0,
  status: 'OK',
  inputs: {
    expectedIncome: 1_200_000,
    incomeSource: 'PLAN',
    obligationsTotal: 0,
    obligationsUnpaid: 0,
    goalContributions: 0,
    reservations: 0,
    pool: 0,
    spentThisPeriod: 0,
    remaining: 0,
    overspent: 0,
  },
  ...overrides,
});

describe('SafeToSpendCard', () => {
  it('shows what the server says is left today against the daily allowance', () => {
    render(
      <MemoryRouter>
        <SafeToSpendCard safe={safe()} />
      </MemoryRouter>,
    );
    expect(screen.getByText('420')).toBeInTheDocument();
    expect(screen.getByText(/من 600 ج\.م/)).toBeInTheDocument();
    expect(screen.getByRole('meter')).toHaveAttribute('aria-valuenow', '70');
  });

  it('explains a missing income instead of drawing a bar', () => {
    render(
      <MemoryRouter>
        <SafeToSpendCard
          safe={safe({ status: 'NO_INCOME', availableToday: 0, dailyAllowance: 0 })}
        />
      </MemoryRouter>,
    );
    expect(screen.getByText(/ضيف دخلك/)).toBeInTheDocument();
    expect(screen.queryByRole('meter')).not.toBeInTheDocument();
  });
});

describe('GoalsCard', () => {
  it('lists the goals with a link to each', () => {
    render(
      <MemoryRouter>
        <GoalsCard goals={[aGoal(), aGoal({ id: 'goal-2', name: 'مقدم عربية' })]} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'مقدم عربية' })).toHaveAttribute(
      'href',
      '/goals/goal-2',
    );
  });

  it('invites the first goal when there are none', () => {
    render(
      <MemoryRouter>
        <GoalsCard goals={[]} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'ضيف هدف' })).toHaveAttribute('href', '/goals');
  });
});
