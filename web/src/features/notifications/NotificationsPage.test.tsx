import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteNotifications, deleteNotificationsById, getNotifications } from '@/lib/api/client';
import { apiFail, apiOk, renderWithApi } from '@/test/api';
import { NotificationsPage } from './NotificationsPage';

vi.mock('@/lib/api/client', async (original) => ({
  ...(await original<typeof import('@/lib/api/client')>()),
  getNotifications: vi.fn(),
  deleteNotifications: vi.fn(),
  deleteNotificationsById: vi.fn(),
}));

const notice = (id: string, read: boolean) => ({
  id,
  title: id,
  body: 'تنبيه',
  kind: 'GENERAL' as const,
  read,
  link: null,
  createdAt: '2026-12-30T10:00:00Z',
});

describe('notification deletion', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getNotifications).mockImplementation(() =>
      apiOk({ items: [notice('one', true), notice('two', false)], unreadCount: 1 }),
    );
  });

  it('deletes one after confirmation and refreshes the list', async () => {
    vi.mocked(deleteNotificationsById).mockImplementation(() => apiOk(undefined));
    renderWithApi(<NotificationsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'امسح إشعار one' }));
    expect(deleteNotificationsById).not.toHaveBeenCalled();
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'امسح' }));
    await waitFor(() =>
      expect(deleteNotificationsById).toHaveBeenCalledWith({ path: { id: 'one' } }),
    );
    await waitFor(() => expect(getNotifications).toHaveBeenCalledTimes(2));
  });

  it('cancels delete read without a request', async () => {
    renderWithApi(<NotificationsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'امسح المقروء' }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'رجوع' }));
    expect(deleteNotifications).not.toHaveBeenCalled();
  });

  it('deletes read notifications and shows a server refusal', async () => {
    vi.mocked(deleteNotifications).mockImplementation(() => apiFail('REFUSED'));
    renderWithApi(<NotificationsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'امسح المقروء' }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'امسح' }));
    await waitFor(() => expect(deleteNotifications).toHaveBeenCalledWith());
    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toBeInTheDocument();
  });
});
