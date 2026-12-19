import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { postSyncTransactions } from '@/lib/api/client';
import { DraftsPage } from './DraftsPage';
import { listDrafts, markAttempted, markConflict, removeDraft, type Draft } from './draft-store';

vi.mock('@/features/auth/session-hooks', () => ({
  useMe: () => ({ data: { user: { id: 'user-1' } }, isPending: false }),
}));
vi.mock('@/features/transactions/record-context', () => ({ useRecord: () => vi.fn() }));
vi.mock('@/lib/api/client', async (original) => ({
  ...(await original<typeof import('@/lib/api/client')>()),
  postSyncTransactions: vi.fn(),
}));
vi.mock('./draft-store', () => ({
  listDrafts: vi.fn(),
  markAttempted: vi.fn(),
  markConflict: vi.fn(),
  removeDraft: vi.fn(),
}));

const draft: Draft = {
  mutationId: 'mutation-1',
  conflict: false,
  attempted: false,
  createdAt: '2026-12-19T10:00:00Z',
  transaction: {
    type: 'EXPENSE',
    accountId: 'account-1',
    categoryId: 'category-1',
    amount: 1250,
    occurredAt: '2026-12-19T10:00:00Z',
  },
  labels: { account: 'Cash', category: 'Food', currency: 'EGP' },
};

function renderPage() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter>
        <DraftsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(listDrafts).mockResolvedValue([draft]);
});

describe('transaction drafts', () => {
  it('sends only after review and retries the same ID after a network failure', async () => {
    vi.mocked(postSyncTransactions)
      .mockResolvedValueOnce({ error: undefined } as never)
      .mockResolvedValueOnce({ data: {}, response: new Response('{}', { status: 200 }) } as never);
    renderPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'راجع' }));
    expect(postSyncTransactions).not.toHaveBeenCalled();
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'أكّد وأرسل' }));
    expect(await within(dialog).findByRole('alert')).toBeVisible();
    expect(removeDraft).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'أكّد وأرسل' }));
    await waitFor(() => expect(removeDraft).toHaveBeenCalledWith('user-1', 'mutation-1'));
    expect(postSyncTransactions).toHaveBeenCalledTimes(2);
    expect(vi.mocked(postSyncTransactions).mock.calls.map(([options]) => options?.body)).toEqual(
      [1, 2].map(() => ({ mutationId: draft.mutationId, transaction: draft.transaction })),
    );
    expect(markAttempted).toHaveBeenCalledWith('user-1', 'mutation-1');
  });

  it('keeps a conflict and prevents resubmission', async () => {
    vi.mocked(postSyncTransactions).mockResolvedValue({
      error: { error: { code: 'CONFLICT', message: 'Conflict' } },
      response: new Response('{}', { status: 409 }),
    } as never);
    renderPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'راجع' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'أكّد وأرسل' }));
    await waitFor(() => expect(markConflict).toHaveBeenCalledWith('user-1', 'mutation-1'));
    await waitFor(() =>
      expect(within(dialog).getByRole('button', { name: 'أكّد وأرسل' })).toBeDisabled(),
    );
    expect(removeDraft).not.toHaveBeenCalled();
  });

  it('discards locally after confirmation without sending', async () => {
    renderPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'امسح المسودة' }));
    expect(removeDraft).not.toHaveBeenCalled();
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'أكّد مسح المسودة' }),
    );
    await waitFor(() => expect(removeDraft).toHaveBeenCalledWith('user-1', 'mutation-1'));
    expect(postSyncTransactions).not.toHaveBeenCalled();
  });
});
