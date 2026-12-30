import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import type { Dashboard, SafeToSpend } from '@/lib/api/client';
import { HeroCard } from './HeroCard';

function renderHero(safe: Partial<SafeToSpend>) {
  const dashboard = {
    currency: 'EGP',
    period: { start: '2026-11-25', end: '2026-12-24' },
    income: { total: 0, changePercent: null },
    spending: { total: 0, changePercent: null },
    daily: [],
    safeToSpend: {
      currency: 'EGP',
      availableToday: 42_000,
      dailyAllowance: 60_000,
      status: 'OK',
      ...safe,
    },
  } as unknown as Dashboard;
  render(
    <MemoryRouter>
      <HeroCard dashboard={dashboard} />
    </MemoryRouter>,
  );
}

describe('HeroCard', () => {
  it("shows what the server says is left today against the day's share", () => {
    renderHero({});
    expect(screen.getByText('420')).toBeInTheDocument();
    expect(screen.getByText(/من 600 ج\.م/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'شوف الخطة' })).toHaveAttribute('href', '/plan');
  });

  it('explains a missing income and links to where it is set', () => {
    renderHero({ status: 'NO_INCOME', availableToday: 0, dailyAllowance: 0 });
    expect(screen.getByText(/ضيف دخلك/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'حدّد مرتبك' })).toHaveAttribute('href', '/plan');
  });
});
