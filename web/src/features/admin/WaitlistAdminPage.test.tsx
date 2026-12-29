import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import * as api from '@/lib/api/client';
import { WaitlistAdminPage } from './WaitlistAdminPage';
import { waitlistCsv } from './waitlist-csv';

vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  getAdminWaitlist: vi.fn(),
  getAdminWaitlistSummary: vi.fn(),
  deleteAdminWaitlistById: vi.fn(),
}));

const reply = (data: unknown) => Promise.resolve({ data, response: new Response() }) as never;

const entry = {
  id: '4c2f6a8e-7d1b-4f3a-9b5c-1a2b3c4d5e6f',
  position: 7,
  founder: true,
  name: 'منى',
  phone: '+201012345678',
  email: 'mona@example.com',
  governorate: 'giza' as const,
  source: 'web' as const,
  utmSource: 'tiktok',
  utmMedium: null,
  utmCampaign: 'v1',
  utmContent: null,
  createdAt: '2026-12-22T10:00:00.000Z',
};

function show(items: unknown[], total: number) {
  vi.mocked(api.getAdminWaitlist).mockReturnValue(
    reply({ items, meta: { page: 1, pageSize: 25, total } }),
  );
  vi.mocked(api.getAdminWaitlistSummary).mockReturnValue(
    reply({
      visits: 40,
      joined: 1,
      sources: [{ channel: 'web', source: 'facebook', campaign: 'v2', visits: 40, joined: 1 }],
    }),
  );
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <WaitlistAdminPage />
    </QueryClientProvider>,
  );
}

describe('admin waitlist page', () => {
  it('lists who joined with the count', async () => {
    show([entry], 1);
    expect(await screen.findByText('منى')).toBeInTheDocument();
    expect(screen.getByText('+201012345678')).toBeInTheDocument();
    expect(screen.getByText('mona@example.com')).toBeInTheDocument();
    expect(screen.getByText('الجيزة')).toBeInTheDocument();
    expect(screen.getByText('tiktok')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'عضو مؤسس' })).toBeInTheDocument();
    expect(await screen.findByText('facebook')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'تصدير CSV' })).toBeEnabled();
  });

  it('deletes a person after a confirmation', async () => {
    vi.mocked(api.deleteAdminWaitlistById).mockReturnValue(reply(undefined));
    show([entry], 1);
    fireEvent.click(await screen.findByRole('button', { name: 'حذف منى' }));
    expect(api.deleteAdminWaitlistById).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'حذف' }));
    await waitFor(() =>
      expect(api.deleteAdminWaitlistById).toHaveBeenCalledWith({ path: { id: entry.id } }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('says so when nobody joined yet', async () => {
    show([], 0);
    expect(await screen.findByText('القايمة فاضية لسه.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'تصدير CSV' })).toBeDisabled();
  });
});

describe('waitlist csv', () => {
  it('quotes cells and defuses formulas', () => {
    const csv = waitlistCsv([
      { ...entry, name: '=HYPERLINK("x")', email: null, utmSource: '+cmd', utmCampaign: null },
    ]);
    expect(csv).toContain(
      '"7","yes","\'=HYPERLINK(""x"")","+201012345678","","الجيزة","web","\'+cmd","",""',
    );
    expect(csv.startsWith('﻿position,founder,name,phone,email,governorate,source,utm_source')).toBe(
      true,
    );
  });
});
