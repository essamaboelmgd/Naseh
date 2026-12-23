import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import * as api from '@/lib/api/client';
import { WaitlistAdminPage } from './WaitlistAdminPage';
import { waitlistCsv } from './waitlist-csv';

vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  getAdminWaitlist: vi.fn(),
}));

const reply = (data: unknown) => Promise.resolve({ data, response: new Response() }) as never;

const entry = {
  id: '4c2f6a8e-7d1b-4f3a-9b5c-1a2b3c4d5e6f',
  name: 'منى',
  phone: '+201012345678',
  email: 'mona@example.com',
  source: 'web' as const,
  createdAt: '2026-12-22T10:00:00.000Z',
};

function show(items: unknown[], total: number) {
  vi.mocked(api.getAdminWaitlist).mockReturnValue(
    reply({ items, meta: { page: 1, pageSize: 25, total } }),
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
    expect(screen.getByText('ويب')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'تصدير CSV' })).toBeEnabled();
  });

  it('says so when nobody joined yet', async () => {
    show([], 0);
    expect(await screen.findByText('القايمة فاضية لسه.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'تصدير CSV' })).toBeDisabled();
  });
});

describe('waitlist csv', () => {
  it('quotes cells and defuses formulas', () => {
    const csv = waitlistCsv([{ ...entry, name: '=HYPERLINK("x")', email: null }]);
    expect(csv).toContain('"\'=HYPERLINK(""x"")","+201012345678","","web"');
    expect(csv.startsWith('﻿name,phone,email,source,joined_at')).toBe(true);
  });
});
