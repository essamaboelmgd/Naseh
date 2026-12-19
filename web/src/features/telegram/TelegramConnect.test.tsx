import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TelegramConnect } from './TelegramConnect';

const api = vi.hoisted(() => ({
  status: vi.fn(),
  link: vi.fn(),
  unlink: vi.fn(),
}));
vi.mock('@/lib/api/client', () => ({
  getTelegram: api.status,
  postTelegramLinkCode: api.link,
  deleteTelegramLink: api.unlink,
  unwrap: (value: Promise<unknown>) => value,
  messageFor: () => 'تعذّر الاتصال',
}));

function show() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <TelegramConnect />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  api.status.mockResolvedValue({ configured: true, linked: false, username: 'NasehMoneyBot' });
  api.link.mockResolvedValue({
    code: 'NSH-abcdefghijklmnop',
    url: 'https://t.me/NasehMoneyBot?start=NSH-abcdefghijklmnop',
    expiresAt: '2099-01-01T00:00:00Z',
  });
});

describe('Telegram connection', () => {
  it('creates a link only when requested', async () => {
    show();
    const user = userEvent.setup();
    const button = await screen.findByRole('button', { name: 'اعمل كود ربط' });
    expect(api.link).not.toHaveBeenCalled();
    await user.click(button);
    expect(await screen.findByRole('link', { name: 'افتح تليجرام' })).toHaveAttribute(
      'href',
      'https://t.me/NasehMoneyBot?start=NSH-abcdefghijklmnop',
    );
  });

  it('shows an unavailable state and handles unlinking', async () => {
    api.status.mockResolvedValueOnce({ configured: false, linked: false, username: null });
    const first = show();
    expect(await screen.findByText(/الربط مش متاح/)).toBeInTheDocument();
    first.unmount();
    api.status.mockResolvedValue({ configured: true, linked: true, username: 'NasehMoneyBot' });
    api.unlink.mockResolvedValue(undefined);
    show();
    await userEvent.setup().click(await screen.findByRole('button', { name: 'افصل الربط' }));
    await waitFor(() => expect(api.unlink).toHaveBeenCalledOnce());
  });
});
