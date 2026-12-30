import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';
import {
  getBillingOrders,
  getBillingOffer,
  getPlans,
  postBillingRedeem,
  type Me,
  type Plan,
  type SubscriptionOrder,
} from '@/lib/api/client';
import { SubscriptionPage } from './SubscriptionPage';
import { GiftCode } from './GiftCode';

vi.mock('@/lib/api/client', async (original) => ({
  ...(await original<typeof import('@/lib/api/client')>()),
  getBillingOrders: vi.fn(),
  getBillingOffer: vi.fn(),
  getPlans: vi.fn(),
  postBillingRedeem: vi.fn(),
}));
vi.mock('@/features/auth/session-hooks', () => ({
  meQueryKey: ['me'],
  useMe: () => ({ data: me, isPending: false, isError: false, refetch: vi.fn() }),
}));
const limits = {
  accounts: null,
  budgets: null,
  goals: null,
  holdings: null,
  bankSenders: null,
  aiQuestionsPerMonth: 10,
  familyMembers: null,
  statementImport: true,
  receiptScan: false,
  exports: true,
  fullHistory: true,
};
const me: Me = {
  user: {
    governorate: null,
    id: 'user',
    name: 'أحمد',
    email: null,
    phone: null,
    role: 'USER',
    currency: 'EGP',
    currencyRevision: 0,
    salaryDay: null,
    locale: 'ar',
    theme: 'system',
    onboarded: true,
    twoFactor: false,
    hasPassword: true,
    createdAt: '2026-12-01T00:00:00Z',
  },
  subscription: {
    planCode: 'FREE',
    planName: 'مجاني',
    planNameEn: 'Free',
    status: 'FREE',
    source: null,
    interval: null,
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
    trialAvailable: false,
    limits,
  },
};
const plan: Plan = {
  code: 'EXTRA',
  name: 'خطة إضافية',
  nameEn: 'Extra',
  description: '',
  descriptionEn: '',
  monthlyPrice: 10000,
  yearlyPrice: 0,
  customDays: null,
  customPrice: null,
  highlighted: true,
  limits,
};
const request: SubscriptionOrder = {
  id: 'request',
  planCode: plan.code,
  planName: plan.name,
  planNameEn: plan.nameEn,
  term: 'MONTH',
  days: 30,
  listPrice: 10000,
  discount: 0,
  amount: 10000,
  promoCode: null,
  status: 'PENDING',
  method: 'محفظة',
  reference: '01012345678',
  note: null,
  reviewNote: null,
  createdAt: '2026-12-29T00:00:00Z',
  reviewedAt: null,
};
const ok = <T,>(data: T) => ({ data, response: new Response(null, { status: 200 }) });
function mount(element: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(['me'], me);
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{element}</MemoryRouter>
    </QueryClientProvider>,
  );
  return client;
}
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getBillingOffer).mockResolvedValue(ok({ offer: null }) as never);
  vi.mocked(getPlans).mockResolvedValue(ok({ plans: [plan] }) as never);
  vi.mocked(getBillingOrders).mockResolvedValue(ok({ orders: [] }) as never);
});
it('shows a pending request above the plan and prevents another purchase', async () => {
  vi.mocked(getBillingOrders).mockResolvedValue(ok({ orders: [request] }) as never);
  mount(<SubscriptionPage />);
  const pending = await screen.findByRole('heading', { name: /مستني المراجعة/ });
  const current = screen.getByText('باقتك الحالية');
  expect(pending.compareDocumentPosition(current) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getByRole('button', { name: 'اشترك' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'الغي الطلب' })).toBeVisible();
});
it('shows the latest rejection reason and collapses older rejected requests', async () => {
  vi.mocked(getBillingOrders).mockResolvedValue(
    ok({
      orders: Array.from({ length: 5 }, (_, index) => ({
        ...request,
        id: String(index),
        status: 'REJECTED' as const,
        reviewNote: `سبب ${index}`,
      })),
    }) as never,
  );
  mount(<SubscriptionPage />);
  expect(await screen.findByText(/سبب 0/)).toBeVisible();
  const history = screen.getByText(/طلباتك السابقة/).closest('details');
  expect(history).not.toHaveAttribute('open');
  expect(screen.getByRole('button', { name: 'ابعت طلب تاني' })).toBeVisible();
});
it('stops highlighting a rejection once a newer request was approved', async () => {
  vi.mocked(getBillingOrders).mockResolvedValue(
    ok({
      orders: [
        { ...request, id: 'new', status: 'APPROVED' as const },
        { ...request, id: 'old', status: 'REJECTED' as const, reviewNote: 'سبب قديم' },
      ],
    }) as never,
  );
  mount(<SubscriptionPage />);
  const reason = await screen.findByText(/سبب قديم/);
  expect(reason.closest('details')).not.toBeNull();
  expect(screen.queryByRole('button', { name: 'ابعت طلب تاني' })).not.toBeInTheDocument();
});
it('asks for the current plan again once a request was approved', async () => {
  vi.mocked(getBillingOrders).mockResolvedValue(ok({ orders: [request] }) as never);
  const client = mount(<SubscriptionPage />);
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  await screen.findByRole('heading', { name: /مستني المراجعة/ });
  expect(invalidate).not.toHaveBeenCalled();
  act(() => {
    client.setQueryData(['billing', 'orders'], { orders: [{ ...request, status: 'APPROVED' }] });
  });
  await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ['me'] }));
});
it('locks the gift field until redemption completes and refreshes subscription', async () => {
  let finish: (() => void) | undefined;
  vi.mocked(postBillingRedeem).mockImplementation(
    () =>
      new Promise<never>((resolve) => {
        finish = () => resolve(ok(me.subscription) as never);
      }),
  );
  const client = mount(<GiftCode />);
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  const user = userEvent.setup();
  const input = screen.getByLabelText('معاك كوبون هدية؟');
  await user.type(input, 'WELCOME');
  await user.click(screen.getByRole('button', { name: 'فعّل الهدية' }));
  expect(input).toBeDisabled();
  expect(screen.getByRole('button', { name: 'فعّل الهدية' })).toBeDisabled();
  act(() => {
    finish?.();
  });
  await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ['me'] }));
  expect(await screen.findByText('الهدية اتفعّلت')).toBeVisible();
  expect(postBillingRedeem).toHaveBeenCalledTimes(1);
});
