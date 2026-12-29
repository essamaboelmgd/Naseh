import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import * as api from '@/lib/api/client';
import { WaitlistRoute } from './WaitlistPage';

vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  getPublicLaunch: vi.fn(),
}));

const reply = (data: unknown) => Promise.resolve({ data, response: new Response() }) as never;

function show(waitlist: boolean) {
  vi.mocked(api.getPublicLaunch).mockReturnValue(reply({ waitlist }));
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter initialEntries={['/waitlist']}>
        <Routes>
          <Route path="/waitlist" element={<WaitlistRoute />} />
          <Route path="/signin" element={<p>sign-in page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('waitlist page', () => {
  it('shows the form and a way in for people with an account while waitlist mode is on', async () => {
    show(true);
    expect(
      await screen.findByRole('heading', { name: 'احجز مكانك في ناصح قبل ما نفتح.' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('الاسم')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /عندك حساب/ })).toHaveAttribute('href', '/signin');
  });

  it('sends visitors to sign-in once waitlist mode is off', async () => {
    show(false);
    expect(await screen.findByText('sign-in page')).toBeInTheDocument();
  });
});
