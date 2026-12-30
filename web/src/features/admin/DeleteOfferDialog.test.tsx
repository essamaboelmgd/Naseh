import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteAdminOffersById } from '@/lib/api/client';
import { apiFail, apiOk, renderWithApi } from '@/test/api';
import { DeleteOfferDialog } from './DeleteOfferDialog';
import type { AdminOffer } from './OffersPage';

vi.mock('@/lib/api/client', async (original) => ({
  ...(await original<typeof import('@/lib/api/client')>()),
  deleteAdminOffersById: vi.fn(),
}));

const onClose = vi.fn();
const open = () =>
  renderWithApi(
    <DeleteOfferDialog offer={{ id: 'o1', name: 'رمضان' } as AdminOffer} onClose={onClose} />,
  );
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));

describe('deleting an offer', () => {
  beforeEach(() => vi.resetAllMocks());

  it('deletes after confirmation', async () => {
    vi.mocked(deleteAdminOffersById).mockImplementation(() => apiOk({ offers: [] }));
    open();
    await press('امسح العرض');
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(deleteAdminOffersById).toHaveBeenCalledWith({ path: { id: 'o1' } });
  });

  it('does nothing when cancelled', async () => {
    open();
    await press('إلغاء');
    expect(onClose).toHaveBeenCalled();
    expect(deleteAdminOffersById).not.toHaveBeenCalled();
  });

  it('shows the refusal for an offer people took', async () => {
    vi.mocked(deleteAdminOffersById).mockImplementation(() => apiFail('OFFER_USED'));
    open();
    await press('امسح العرض');
    expect(await screen.findByRole('alert')).toHaveTextContent('اقفله بدل ما تمسحه');
    expect(onClose).not.toHaveBeenCalled();
  });
});
