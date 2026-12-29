import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import * as api from '@/lib/api/client';
import { WaitlistRoute } from './WaitlistPage';

vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  getPublicLaunch: vi.fn(),
  postPublicVisit: vi.fn(() => Promise.resolve({})),
}));

const reply = (data: unknown) => Promise.resolve({ data, response: new Response() }) as never;

function show(waitlist: boolean, founderOffer = true, path = '/waitlist') {
  vi.mocked(api.getPublicLaunch).mockReturnValue(reply({ waitlist, founderOffer }));
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter initialEntries={[path]}>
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
    expect(
      await screen.findByText('أول 500 يسجلوا: 3 شهور بريميوم مجانًا + خصم 50% بعدها'),
    ).toBeInTheDocument();
  });

  it('keeps the English picked on the landing page', async () => {
    show(true, true, '/waitlist?lang=en');
    const title = await screen.findByRole('heading', {
      name: 'Reserve your spot in Naseh before we open.',
    });
    expect(title.closest('[lang]')).toHaveAttribute('dir', 'ltr');
  });

  it('drops the offer once the 500 places are gone', async () => {
    show(true, false);
    await vi.waitFor(() => expect(api.getPublicLaunch).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.getByLabelText('الاسم')).toBeInTheDocument();
    expect(screen.queryByText(/أول 500 يسجلوا/)).not.toBeInTheDocument();
  });

  it('still takes sign-ups when the launch check fails', async () => {
    vi.mocked(api.getPublicLaunch).mockRejectedValue(new Error('offline'));
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/waitlist']}>
          <WaitlistRoute />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(await screen.findByLabelText('الاسم')).toBeInTheDocument();
  });

  it('sends visitors to sign-in once waitlist mode is off', async () => {
    show(false);
    expect(await screen.findByText('sign-in page')).toBeInTheDocument();
  });
});
