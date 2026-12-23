import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '@/lib/api/client';
import { LandingPage } from './LandingPage';

vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  getPublicLaunch: vi.fn(),
  postWaitlist: vi.fn(),
}));

const reply = (data: unknown) => Promise.resolve({ data, response: new Response() }) as never;

function show(waitlist: boolean) {
  vi.mocked(api.getPublicLaunch).mockReturnValue(reply({ waitlist }));
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.mocked(api.postWaitlist).mockReset();
});

describe('landing page', () => {
  it('links to sign-in and explains the bank password question', async () => {
    show(false);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('فلوسك بتتسجل');
    expect(screen.getByText('كل مميزات ناصح مجانًا')).toBeInTheDocument();
    expect(screen.getByText('باقي مميزات ناصح مجانية للكل')).toBeInTheDocument();
    expect(document.querySelector('.landing-phone')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /هل ناصح بيعرف باسورد البنك/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: /بيشتغل على آيفون/ }));
    expect(screen.getByRole('button', { name: /بيشتغل على آيفون/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(
      screen
        .getAllByRole('link', { name: /App Store/ })
        .every((link) => link.getAttribute('href') === '/download?platform=ios'),
    ).toBe(true);
    expect(screen.getAllByRole('link', { name: /ابدأ على الويب/ }).length).toBeGreaterThan(0);
    await vi.waitFor(() => {
      expect(api.getPublicLaunch).toHaveBeenCalled();
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.getAllByRole('link', { name: /Google Play/ }).length).toBeGreaterThan(0);
    expect(screen.queryByRole('link', { name: 'انضم لقايمة الانتظار' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('رقم الموبايل')).not.toBeInTheDocument();
  });

  it('switches the landing page to English and back', () => {
    show(false);
    fireEvent.click(screen.getAllByRole('button', { name: 'English' })[0] as HTMLElement);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Your money gets tracked');
    expect(screen.getByRole('main')).toHaveAttribute('dir', 'ltr');
    fireEvent.click(screen.getAllByRole('button', { name: 'العربية' })[0] as HTMLElement);
    expect(screen.getByRole('main')).toHaveAttribute('dir', 'rtl');
  });

  it('swaps the calls to action for the waitlist while the server is in waitlist mode', async () => {
    show(true);
    expect(await screen.findByLabelText('رقم الموبايل')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'انضم لقايمة الانتظار' }).length).toBeGreaterThan(0);
    expect(screen.queryByRole('link', { name: /App Store/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /ابدأ على الويب/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'دخول' })).toHaveAttribute(
      'href',
      '/signin?existing=1',
    );
  });

  it('shows the waitlist form in English and the position after joining', async () => {
    vi.mocked(api.postWaitlist).mockReturnValue(reply({ position: 7 }));
    show(true);
    fireEvent.click(screen.getAllByRole('button', { name: 'English' })[0] as HTMLElement);
    fireEvent.change(await screen.findByLabelText('Name'), { target: { value: 'Mona' } });
    fireEvent.change(screen.getByLabelText('Mobile number'), { target: { value: '01012345678' } });
    fireEvent.click(screen.getByRole('button', { name: 'Join the waitlist' }));
    expect(await screen.findByText('You are on the list')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(api.postWaitlist).toHaveBeenCalledWith({
      body: { name: 'Mona', phone: '01012345678', source: 'web' },
    });
  });
});
