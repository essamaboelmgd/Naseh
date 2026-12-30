import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { patchSplitsById } from '@/lib/api/client';
import { apiFail, apiOk, renderWithApi } from '@/test/api';
import { RenameSplitDialog } from './RenameSplitDialog';

vi.mock('@/lib/api/client', async (original) => ({
  ...(await original<typeof import('@/lib/api/client')>()),
  patchSplitsById: vi.fn(),
}));

const onClose = vi.fn();
const open = () => renderWithApi(<RenameSplitDialog id="s1" title="عشا" onClose={onClose} />);
const retitle = async (text: string) => {
  const field = screen.getByLabelText('اسم الفاتورة');
  await userEvent.clear(field);
  await userEvent.type(field, text);
  await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
};

describe('renaming a split bill', () => {
  beforeEach(() => vi.resetAllMocks());

  it('sends the trimmed title and closes', async () => {
    vi.mocked(patchSplitsById).mockImplementation(() => apiOk({}));
    open();
    await retitle('غدا ');
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(patchSplitsById).toHaveBeenCalledWith({ path: { id: 's1' }, body: { title: 'غدا' } });
  });

  it('closes without saving', async () => {
    open();
    await userEvent.click(screen.getByRole('button', { name: 'اقفل' }));
    expect(patchSplitsById).not.toHaveBeenCalled();
  });

  it('shows the error and stays open', async () => {
    vi.mocked(patchSplitsById).mockImplementation(() => apiFail('X', 'NOT_FOUND', 404));
    open();
    await retitle('غدا');
    expect(await screen.findByRole('alert')).toHaveTextContent('مش موجودة');
    expect(onClose).not.toHaveBeenCalled();
  });
});
