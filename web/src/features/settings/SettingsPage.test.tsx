import { QueryClient, QueryClientProvider, useQueryClient, useQuery } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '@/lib/api/client';
import { ApiError } from '@/lib/api/client';
import { SettingsPage } from './SettingsPage';
import { ThemeSync } from './ThemeSync';
import { setBalancesHidden, setLocalTheme } from './preferences';
import { deleteAccount, downloadExport, exportTransactions, savePreferences } from './settings-api';

const signOut = vi.fn().mockResolvedValue(undefined);
vi.mock('@/features/auth/session-hooks', () => ({
  useMe: () => useQuery({ queryKey: ['me'], queryFn: () => Promise.resolve(me), enabled: false }),
  useSetMe: () => {
    const client = useQueryClient();
    return (me: Me) => client.setQueryData(['me'], me);
  },
  useSignOut: () => signOut,
}));
vi.mock('@/features/push/PushSettings', () => ({ PushSettings: () => null }));
vi.mock('./settings-api', async (original) => ({
  ...(await original<typeof import('./settings-api')>()),
  savePreferences: vi.fn(),
  deleteAccount: vi.fn(),
  exportTransactions: vi.fn(),
  downloadExport: vi.fn(),
}));

const me: Me = {
  user: {
    governorate: null,
    id: 'user-1',
    name: 'Test User',
    phone: null,
    email: 'test@example.com',
    role: 'USER',
    currency: 'EGP',
    currencyRevision: 0,
    salaryDay: 25,
    locale: 'en',
    theme: 'system',
    onboarded: true,
    twoFactor: false,
    hasPassword: true,
    createdAt: '2025-03-01T00:00:00.000Z',
  },
  subscription: {
    planCode: 'FREE',
    planName: 'مجاني',
    planNameEn: 'Free',
    status: 'FREE',
    source: null,
    interval: null,
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
    trialAvailable: true,
    limits: {
      accounts: 3,
      budgets: 3,
      goals: 2,
      holdings: 3,
      bankSenders: 1,
      aiQuestionsPerMonth: 10,
      familyMembers: 1,
      statementImport: false,
      receiptScan: false,
      exports: true,
      fullHistory: false,
    },
  },
};

function renderSettings(data = me) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(['me'], data);
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ThemeSync />
        <SettingsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return client;
}

beforeEach(() => {
  vi.clearAllMocks();
  setBalancesHidden(false);
  setLocalTheme('system');
});

it('shows the server name for an administrator-created plan', () => {
  renderSettings({
    ...me,
    subscription: {
      ...me.subscription,
      planCode: 'PLAN_EXTRA',
      planName: 'خطة زيادة',
      planNameEn: 'Extra plan',
    },
  });
  expect(screen.getByText('Extra plan')).toBeVisible();
});

describe('settings', () => {
  it('saves language and theme and applies the returned theme', async () => {
    vi.mocked(savePreferences)
      .mockResolvedValueOnce({ ...me, user: { ...me.user, theme: 'dark' } })
      .mockResolvedValueOnce({ ...me, user: { ...me.user, theme: 'dark', locale: 'ar' } });
    renderSettings();
    const user = userEvent.setup();
    await user.click(screen.getByRole('radio', { name: 'Dark' }));
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('dark'));
    expect(savePreferences).toHaveBeenNthCalledWith(1, { theme: 'dark' });
    await user.click(screen.getByRole('radio', { name: 'Arabic' }));
    expect(await screen.findByRole('heading', { name: 'الإعدادات' })).toBeVisible();
    expect(savePreferences).toHaveBeenNthCalledWith(2, { locale: 'ar' });
    await user.click(screen.getByRole('switch', { name: 'اخفي الأرصدة' }));
    expect(screen.getByRole('switch', { name: 'اخفي الأرصدة' })).toBeChecked();
  });

  it('exports the selected format only after confirmation and respects the plan flag', async () => {
    const file = {
      fileName: 'transactions.xlsx',
      mimeType: 'application/octet-stream',
      contentBase64: 'YQ==',
    };
    vi.mocked(exportTransactions).mockResolvedValue(file);
    renderSettings();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Export' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('radio', { name: 'Excel' }));
    expect(exportTransactions).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Export' }));
    await waitFor(() => expect(downloadExport).toHaveBeenCalledWith(file));
    expect(exportTransactions).toHaveBeenCalledWith('xlsx');
    expect(screen.getByRole('status')).toHaveTextContent('File ready');
  });

  it('disables export when the plan flag is off', () => {
    renderSettings({
      ...me,
      subscription: { ...me.subscription, limits: { ...me.subscription.limits, exports: false } },
    });
    expect(screen.getByRole('button', { name: 'Export' })).toBeDisabled();
    expect(screen.getByText('Export is unavailable on your current plan.')).toBeVisible();
  });

  it('requires DELETE and explains recent sign-in failures', async () => {
    vi.mocked(deleteAccount).mockRejectedValue(
      new ApiError(403, 'FORBIDDEN', '', { reason: 'RECENT_SIGN_IN_REQUIRED' }),
    );
    renderSettings();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Delete account' }));
    const dialog = screen.getByRole('dialog');
    const confirm = within(dialog).getByRole('button', { name: 'Confirm account deletion' });
    expect(confirm).toBeDisabled();
    await user.type(within(dialog).getByRole('textbox', { name: 'DELETE' }), 'DELETE');
    expect(deleteAccount).not.toHaveBeenCalled();
    await user.click(confirm);
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Sign out and sign in again',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Sign out' }));
    expect(signOut).toHaveBeenCalledOnce();
  });
});
