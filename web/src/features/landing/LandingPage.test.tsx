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
  postPublicVisit: vi.fn(() => Promise.resolve({})),
  getPlans: vi.fn(),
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
  vi.mocked(api.getPlans).mockReturnValue(reply({ plans: [] }));
});

describe('landing page', () => {
  it('links to sign-in and explains the bank password question', async () => {
    show(false);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('فلوسك بتتسجل');
    expect(
      screen.getByText('كل مميزات ناصح مجانًا. بريميوم للذكاء الاصطناعي بس.'),
    ).toBeInTheDocument();
    expect(screen.getByText('دهب وأسهم وشهادات في مكان واحد')).toBeInTheDocument();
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

  it('makes no invented claims and limits message reading to Android', () => {
    show(false);
    expect(screen.queryByText(/★/)).not.toBeInTheDocument();
    expect(screen.queryByText('الناس بتقول إيه')).not.toBeInTheDocument();
    expect(screen.getAllByText(/على أندرويد/).length).toBeGreaterThanOrEqual(4);
    expect(screen.getByRole('link', { name: 'كلّمنا' })).toHaveAttribute(
      'href',
      'mailto:getnaseh@gmail.com',
    );
  });

  it('switches the landing page to English and back', () => {
    show(false);
    fireEvent.click(screen.getAllByRole('button', { name: 'English' })[0] as HTMLElement);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Your money gets tracked');
    expect(screen.getByRole('main')).toHaveAttribute('dir', 'ltr');
    fireEvent.click(screen.getAllByRole('button', { name: 'العربية' })[0] as HTMLElement);
    expect(screen.getByRole('main')).toHaveAttribute('dir', 'rtl');
  });

  it('sends every call to action to the waitlist page and keeps sign-in in waitlist mode', async () => {
    show(true);
    const joins = await screen.findAllByRole('link', { name: 'انضم لقايمة الانتظار' });
    expect(joins.length).toBeGreaterThan(0);
    for (const link of joins) expect(link).toHaveAttribute('href', '/waitlist');
    expect(screen.queryByRole('link', { name: /App Store/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /ابدأ على الويب/ })).not.toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'دخول' })[0]).toHaveAttribute('href', '/signin');
    expect(screen.queryByRole('link', { name: 'ناصح للويب' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('رقم الموبايل')).not.toBeInTheDocument();
  });

  it('shows the free and premium plans with what each includes', async () => {
    vi.mocked(api.getPlans).mockReturnValue(
      reply({
        plans: [
          { code: 'FREE', monthlyPrice: 0, yearlyPrice: 0, limits: {} },
          { code: 'PREMIUM', monthlyPrice: 7900, yearlyPrice: 59900, limits: {} },
        ],
      }),
    );
    show(false);
    expect(await screen.findByText('79')).toBeInTheDocument();
    expect(screen.getAllByText('اسأل ناصح بلا حدود').length).toBe(2);
    fireEvent.click(screen.getByRole('button', { name: /سنوي/ }));
    expect(screen.getByText('599')).toBeInTheDocument();
    expect(screen.getByText(/37%/)).toBeInTheDocument();
  });
});
