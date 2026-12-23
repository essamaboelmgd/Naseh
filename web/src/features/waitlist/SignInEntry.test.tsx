import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import * as api from '@/lib/api/client';
import { SignInEntry } from './SignInEntry';

vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  getPublicLaunch: vi.fn(),
  getAuthProviders: vi.fn(),
}));

const reply = (data: unknown) => Promise.resolve({ data, response: new Response() }) as never;

function show(waitlist: boolean, url = '/signin') {
  vi.mocked(api.getPublicLaunch).mockReturnValue(reply({ waitlist }));
  vi.mocked(api.getAuthProviders).mockReturnValue(
    reply({
      phone: true,
      phoneSignUp: 'otp',
      email: false,
      password: false,
      google: false,
      apple: false,
    }),
  );
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter initialEntries={[url]}>
        <SignInEntry />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('sign-in route', () => {
  it('shows the waitlist, with a way back to sign-in, in waitlist mode', async () => {
    show(true);
    expect(await screen.findByRole('heading', { name: 'احجز مكانك في ناصح قبل ما نفتح.' })).toBeInTheDocument();
    expect(screen.getByLabelText('الاسم')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'ادخل' })).toHaveAttribute(
      'href',
      '/signin?existing=1',
    );
    expect(screen.queryByRole('button', { name: 'ابعتلي الكود' })).not.toBeInTheDocument();
  });

  it('shows normal sign-in to people who say they have an account', async () => {
    show(true, '/signin?existing=1');
    expect(await screen.findByRole('button', { name: 'ابعتلي الكود' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'احجز مكانك في ناصح قبل ما نفتح.' })).not.toBeInTheDocument();
  });

  it('shows normal sign-in when waitlist mode is off', async () => {
    show(false);
    expect(await screen.findByRole('button', { name: 'ابعتلي الكود' })).toBeInTheDocument();
  });
});
