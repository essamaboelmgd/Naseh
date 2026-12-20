import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import type { Account } from '@/lib/api/client';
import { orderAccounts } from './account-management-api';
import { AccountOrderDialog } from './AccountOrderDialog';

vi.mock('./account-management-api', () => ({ orderAccounts: vi.fn() }));

describe('account ordering', () => {
  it('submits the complete active list in the chosen order', async () => {
    const accounts = [
      { id: 'a', name: 'Bank', archived: false },
      { id: 'b', name: 'Cash', archived: false },
      { id: 'c', name: 'Old', archived: true },
    ] as Account[];
    const close = vi.fn();
    vi.mocked(orderAccounts).mockResolvedValueOnce({} as Awaited<ReturnType<typeof orderAccounts>>);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <AccountOrderDialog accounts={accounts} onClose={close} />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: /حرّك لفوق.*Cash/ }));
    fireEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await waitFor(() => expect(orderAccounts).toHaveBeenCalledWith(['b', 'a']));
    await waitFor(() => expect(close).toHaveBeenCalled());
  });
});
