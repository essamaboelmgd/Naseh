import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import * as api from '@/lib/api/client';
import { SignInEntry } from './SignInEntry';

vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  getPublicLaunch: vi.fn(),
  getAuthProviders: vi.fn(),
}));

const reply = (data: unknown) => Promise.resolve({ data, response: new Response() }) as never;

function show(waitlist: boolean, phoneSignUp: 'otp' | 'password' = 'otp') {
  vi.mocked(api.getPublicLaunch).mockReturnValue(reply({ waitlist }));
  vi.mocked(api.getAuthProviders).mockReturnValue(
    reply({
      phone: true,
      phoneSignUp,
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
      <MemoryRouter initialEntries={['/signin']}>
        <Routes>
          <Route path="/signin" element={<SignInEntry />} />
          <Route path="/waitlist" element={<p>waitlist page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('sign-in route', () => {
  it('keeps sign-in open in waitlist mode and points new people to the waitlist', async () => {
    show(true);
    expect(await screen.findByRole('button', { name: 'ابعتلي الكود' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'انضم لقايمة الانتظار' })).toHaveAttribute(
      'href',
      '/waitlist',
    );
  });

  it('hides creating an account in waitlist mode when numbers sign up with a password', async () => {
    show(true, 'password');
    expect(await screen.findByRole('button', { name: 'ادخل' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'حساب جديد' })).not.toBeInTheDocument();
  });

  it('offers a new account when waitlist mode is off', async () => {
    show(false, 'password');
    expect(await screen.findByRole('button', { name: 'حساب جديد' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'انضم لقايمة الانتظار' })).not.toBeInTheDocument();
  });

  it('shows normal sign-in when waitlist mode is off', async () => {
    show(false);
    expect(await screen.findByRole('button', { name: 'ابعتلي الكود' })).toBeInTheDocument();
  });
});
