import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getAdminBlocks, patchAdminBlocksById } from '@/lib/api/client';
import { apiFail, apiOk, renderWithApi } from '@/test/api';
import { BlocksPage } from './BlocksPage';

vi.mock('@/lib/api/client', async (original) => ({
  ...(await original<typeof import('@/lib/api/client')>()),
  getAdminBlocks: vi.fn(),
  patchAdminBlocksById: vi.fn(),
}));

describe('editing a block reason', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getAdminBlocks).mockImplementation(() =>
      apiOk({
        items: [
          {
            id: 'b1',
            kind: 'EMAIL',
            value: 'x@example.com',
            reason: 'قديم',
            createdAt: '2026-12-30T10:00:00Z',
            expiresAt: null,
            creatorName: null,
          },
        ],
        meta: { total: 1, page: 1, pageSize: 20 },
      }),
    );
  });

  it('sends only the changed reason', async () => {
    vi.mocked(patchAdminBlocksById).mockImplementation(() => apiOk({}));
    renderWithApi(<BlocksPage />);
    await userEvent.click(
      await screen.findByRole('button', { name: 'تعديل سبب حظر x@example.com' }),
    );
    const dialog = screen.getByRole('dialog');
    await userEvent.clear(within(dialog).getByLabelText('السبب'));
    await userEvent.type(within(dialog).getByLabelText('السبب'), 'جديد');
    await userEvent.click(within(dialog).getByRole('button', { name: 'احفظ السبب' }));
    await waitFor(() =>
      expect(patchAdminBlocksById).toHaveBeenCalledWith({
        path: { id: 'b1' },
        body: { reason: 'جديد' },
      }),
    );
  });

  it('cancels without saving', async () => {
    renderWithApi(<BlocksPage />);
    await userEvent.click(
      await screen.findByRole('button', { name: 'تعديل سبب حظر x@example.com' }),
    );
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'اقفل' }));
    expect(patchAdminBlocksById).not.toHaveBeenCalled();
  });

  it('keeps the dialog open on refusal', async () => {
    vi.mocked(patchAdminBlocksById).mockImplementation(() => apiFail('REFUSED'));
    renderWithApi(<BlocksPage />);
    await userEvent.click(
      await screen.findByRole('button', { name: 'تعديل سبب حظر x@example.com' }),
    );
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('السبب'), ' جديد');
    await userEvent.click(within(dialog).getByRole('button', { name: 'احفظ السبب' }));
    expect(await within(dialog).findByRole('alert')).toBeInTheDocument();
  });
});
