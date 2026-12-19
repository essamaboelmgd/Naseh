import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { AccountTile } from '@/features/accounts/AccountTile';
import { dueLabel } from '@/features/recurring/recurring-labels';
import type { Account } from '@/lib/api/client';
import { localizedDates } from './dates';
import { translate } from './translations';

describe('web localization', () => {
  it('defaults to Arabic and updates labels when the saved locale changes', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const account = {
      id: 'a',
      name: 'My wallet',
      kind: 'BANK',
      balance: 10000,
      currency: 'EGP',
      last4: null,
      archived: false,
      excludeFromTotal: false,
    } as Account;
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <AccountTile account={account} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByText('حساب بنكي')).toBeInTheDocument();
    act(() => {
      client.setQueryData(['me'], { user: { locale: 'en' } });
    });
    await waitFor(() => expect(screen.getByText('Bank account')).toBeInTheDocument());
    expect(screen.getByText('My wallet')).toBeInTheDocument();
    act(() => {
      client.setQueryData(['me'], { user: { locale: 'ar' } });
    });
    await waitFor(() => expect(screen.getByText('حساب بنكي')).toBeInTheDocument());
  });

  it('keeps unknown content intact and formats dates and due labels by locale', () => {
    expect(translate('en', 'اسم خاص')).toBe('اسم خاص');
    expect(translate('ar', 'حساب بنكي')).toBe('حساب بنكي');
    expect(localizedDates('en').month(new Date(2026, 11, 19))).toBe('December 2026');
    expect(dueLabel(2, 'en')).toBe('In 2 days');
    expect(dueLabel(-1, 'en')).toBe('1 day overdue');
    expect(dueLabel(0)).toBe('النهارده');
  });

  it('localizes relative dates and validation copy without changing user content', () => {
    const now = new Date(2026, 11, 19, 12);
    const dates = localizedDates('en');
    expect(dates.relativeDay(now.toISOString(), now)).toBe('Today');
    expect(dates.relativeDay(new Date(2026, 11, 18, 12).toISOString(), now)).toBe('Yesterday');
    expect(dates.keyLong('2026-12-19')).toBe('19 December 2026');
    expect(translate('en', 'اختار حسابين مختلفين.')).toBe('Select two different accounts.');
    expect(translate('en', 'ميزانية البيت الخاصة')).toBe('ميزانية البيت الخاصة');
  });
});
