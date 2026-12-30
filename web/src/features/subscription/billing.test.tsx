import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  getPlans,
  getBillingMethods,
  getBillingOffer,
  postBillingOfferByIdClaim,
  postBillingQuote,
  postBillingOrders,
  postBillingOrdersByIdCancel,
  type Plan,
  type SubscriptionOrder,
} from '@/lib/api/client';
import { BuyDialog } from './BuyDialog';
import { OfferCard } from './OfferCard';
import { OrderRow } from './Orders';
import { LandingPlans } from '@/features/landing/LandingPlans';
import { billingError, promoReasons } from './billing-copy';

vi.mock('@/lib/api/client', async (original) => ({
  ...(await original<typeof import('@/lib/api/client')>()),
  getPlans: vi.fn(),
  getBillingMethods: vi.fn(),
  getBillingOffer: vi.fn(),
  postBillingOfferByIdClaim: vi.fn(),
  postBillingQuote: vi.fn(),
  postBillingOrders: vi.fn(),
  postBillingOrdersByIdCancel: vi.fn(),
}));
const ok = <T,>(data: T) => ({ data, response: new Response(null, { status: 200 }) });
const fail = (code: string, reason?: string) => ({
  error: { error: { code, message: code, details: { reason } } },
  response: new Response(null, { status: 409 }),
});
const plan: Plan = {
  code: 'PLAN_EXTRA',
  name: 'خطة زيادة',
  nameEn: 'Extra plan',
  description: '',
  descriptionEn: '',
  monthlyPrice: 10000,
  yearlyPrice: 100000,
  customDays: 45,
  customPrice: 12000,
  highlighted: true,
  limits: {
    accounts: null,
    budgets: null,
    goals: null,
    holdings: null,
    bankSenders: null,
    aiQuestionsPerMonth: 30,
    familyMembers: null,
    statementImport: true,
    receiptScan: true,
    exports: true,
    fullHistory: true,
  },
};
const quoted = { listPrice: 10000, discount: 1000, amount: 9000, days: 30, promoCode: null };
const pending: SubscriptionOrder = {
  id: 'order-1',
  planCode: plan.code,
  planName: plan.name,
  planNameEn: plan.nameEn,
  term: 'MONTH',
  days: 30,
  listPrice: 10000,
  discount: 1000,
  amount: 9000,
  promoCode: null,
  status: 'PENDING',
  method: 'محفظة',
  reference: '01012345678',
  note: null,
  reviewNote: null,
  createdAt: '2026-12-29T12:00:00Z',
  reviewedAt: null,
};
function mount(node: React.ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{node}</MemoryRouter>
    </QueryClientProvider>,
  );
  return client;
}
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(postBillingQuote).mockResolvedValue(ok(quoted) as never);
  vi.mocked(getBillingMethods).mockResolvedValue(
    ok({
      methods: [
        { id: 'wallet', name: 'محفظة', account: '01000000000', instructions: 'حوّل على الرقم ده' },
      ],
    }) as never,
  );
  vi.mocked(postBillingOrders).mockResolvedValue(ok(pending) as never);
  vi.mocked(getBillingOffer).mockResolvedValue(ok({ offer: null }) as never);
});
async function reachConfirmation() {
  const user = userEvent.setup();
  mount(<BuyDialog plan={plan} person="أحمد" onClose={vi.fn()} />);
  await user.click(await screen.findByRole('button', { name: 'كمّل' }));
  await user.click(await screen.findByRole('radio', { name: 'محفظة' }));
  expect(screen.getByText('01000000000')).toBeVisible();
  expect(screen.getByText('حوّل على الرقم ده')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'حوّلت الفلوس، كمّل' }));
  await user.type(screen.getByLabelText('الرقم أو الاسم اللي حوّلت منه'), '01012345678');
  return user;
}
describe('buying', () => {
  it('keeps the reviewed price after returning from payment', async () => {
    const user = await reachConfirmation();
    vi.mocked(postBillingQuote).mockResolvedValue(ok({ ...quoted, amount: 15000 }) as never);
    await act(async () => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
      await Promise.resolve();
    });
    expect(postBillingQuote).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'أكّد وابعت الطلب' }));
    await screen.findByText('طلبك وصل، بنراجعه ونفعّله');
    expect(vi.mocked(postBillingOrders).mock.calls[0]?.[0]?.body?.expectedAmount).toBe(9000);
    focusManager.setFocused(undefined);
  });
  it('submits the quoted total and shows receipt without a time promise', async () => {
    const user = await reachConfirmation();
    expect(screen.getByText('أحمد')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'أكّد وابعت الطلب' }));
    expect(await screen.findByText('طلبك وصل، بنراجعه ونفعّله')).toBeVisible();
    expect(postBillingOrders).toHaveBeenCalledWith({
      body: {
        planCode: plan.code,
        term: 'MONTH',
        methodId: 'wallet',
        reference: '01012345678',
        expectedAmount: 9000,
      },
    });
  });
  it('refreshes PRICE_CHANGED and requires another review', async () => {
    const user = await reachConfirmation();
    vi.mocked(postBillingOrders).mockResolvedValueOnce(fail('PRICE_CHANGED') as never);
    vi.mocked(postBillingQuote).mockResolvedValue(ok({ ...quoted, amount: 9500 }) as never);
    await user.click(screen.getByRole('button', { name: 'أكّد وابعت الطلب' }));
    await waitFor(() => expect(postBillingQuote).toHaveBeenCalledTimes(2));
    expect(await screen.findByLabelText('مدة الاشتراك')).toBeVisible();
    expect(
      screen.getAllByText('السعر اتغير. حدّثنا السعر، راجع الإجمالي قبل ما تبعت.').length,
    ).toBeGreaterThan(0);
    await user.click(screen.getByRole('button', { name: 'كمّل' }));
    await user.click(await screen.findByRole('button', { name: 'حوّلت الفلوس، كمّل' }));
    await user.click(screen.getByRole('button', { name: 'أكّد وابعت الطلب' }));
    expect(vi.mocked(postBillingOrders).mock.calls.at(-1)?.[0]?.body?.expectedAmount).toBe(9500);
  });
  it('stops when payment methods are empty', async () => {
    vi.mocked(getBillingMethods).mockResolvedValue(ok({ methods: [] }) as never);
    const user = userEvent.setup();
    mount(<BuyDialog plan={plan} person="أحمد" onClose={vi.fn()} />);
    await user.click(await screen.findByRole('button', { name: 'كمّل' }));
    expect(
      await screen.findByText('الاشتراك بيفتح قريب. مفيش طرق دفع متاحة دلوقتي.'),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'أكّد وابعت الطلب' })).not.toBeInTheDocument();
    expect(postBillingOrders).not.toHaveBeenCalled();
  });
  it('skips methods and reference for a zero total', async () => {
    vi.mocked(postBillingQuote).mockResolvedValue(
      ok({ ...quoted, discount: 10000, amount: 0, promoCode: 'GIFT100' }) as never,
    );
    const user = userEvent.setup();
    mount(<BuyDialog plan={plan} person="أحمد" onClose={vi.fn()} />);
    await user.click(await screen.findByRole('button', { name: 'كمّل' }));
    expect(screen.queryByLabelText('الرقم أو الاسم اللي حوّلت منه')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'أكّد وابعت الطلب' }));
    await screen.findByText('طلبك وصل، بنراجعه ونفعّله');
    expect(getBillingMethods).not.toHaveBeenCalled();
    expect(postBillingOrders).toHaveBeenCalledWith({
      body: { planCode: plan.code, term: 'MONTH', promoCode: 'GIFT100', expectedAmount: 0 },
    });
  });
  it('asks for a price only when the code is applied, not on every letter', async () => {
    const user = userEvent.setup();
    mount(<BuyDialog plan={plan} person="أحمد" onClose={vi.fn()} />);
    await screen.findByText('الإجمالي');
    await user.type(screen.getByLabelText('كود خصم (اختياري)'), 'WELCOME');
    expect(postBillingQuote).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'طبّق الكود' }));
    await waitFor(() => expect(postBillingQuote).toHaveBeenCalledTimes(2));
    expect(vi.mocked(postBillingQuote).mock.calls[1]?.[0]?.body?.promoCode).toBe('WELCOME');
  });
  it('shows the gift-code direction in the discount flow', async () => {
    vi.mocked(postBillingQuote).mockResolvedValue(fail('PROMO_INVALID', 'WRONG_KIND') as never);
    mount(<BuyDialog plan={plan} person="أحمد" onClose={vi.fn()} />);
    expect(await screen.findByText('ده كوبون هدية، اكتبه في خانة الكوبون')).toBeVisible();
    expect(screen.getByRole('button', { name: 'كمّل' })).toBeDisabled();
  });
  it.each(Object.entries(promoReasons))('explains code reason %s', (reason, message) => {
    expect(billingError(new ApiError(409, 'PROMO_INVALID', '', { reason }), (text) => text)).toBe(
      message,
    );
  });
  it('explains the actual unavailable-offer and payment-method error shapes', () => {
    expect(
      billingError(
        new ApiError(409, 'CONFLICT', '', { reason: 'OFFER_UNAVAILABLE' }),
        (text) => text,
      ),
    ).toBe('العرض مش متاح دلوقتي.');
    expect(
      billingError(
        new ApiError(400, 'VALIDATION_FAILED', '', { field: 'methodId' }),
        (text) => text,
      ),
    ).toBe('طريقة الدفع دي مش متاحة دلوقتي. اختار طريقة تانية.');
  });
});
it('shows pending request details and confirms cancellation', async () => {
  vi.mocked(postBillingOrdersByIdCancel).mockResolvedValue(ok(pending) as never);
  const user = userEvent.setup();
  mount(<OrderRow order={pending} person="أحمد" onBuy={vi.fn()} />);
  expect(screen.getByText('01012345678')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'الغي الطلب' }));
  const dialog = screen.getByRole('dialog', { name: 'تأكيد إلغاء الطلب' });
  expect(within(dialog).getByText(/أحمد/)).toBeVisible();
  await user.click(within(dialog).getByRole('button', { name: 'أكّد إلغاء الطلب' }));
  await waitFor(() =>
    expect(postBillingOrdersByIdCancel).toHaveBeenCalledWith({ path: { id: 'order-1' } }),
  );
});
it('claims an offer and invalidates the subscription', async () => {
  vi.mocked(getBillingOffer).mockResolvedValue(
    ok({
      offer: {
        id: 'offer-1',
        message: 'هدية ليك مننا',
        planName: plan.name,
        planNameEn: plan.nameEn,
        days: 14,
        endsAt: '2027-01-15T00:00:00Z',
      },
    }) as never,
  );
  vi.mocked(postBillingOfferByIdClaim).mockResolvedValue(ok({}) as never);
  const user = userEvent.setup();
  const client = mount(<OfferCard />);
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  expect(await screen.findByText('هدية ليك مننا')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'خد العرض' }));
  await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ['me'] }));
  expect(postBillingOfferByIdClaim).toHaveBeenCalledWith({ path: { id: 'offer-1' } });
});
it('lists an extra active landing plan and omits unavailable prices', async () => {
  vi.mocked(getPlans).mockResolvedValue(
    ok({
      plans: [plan, { ...plan, code: 'ANOTHER', name: 'خطة جديدة', monthlyPrice: 0 }],
    }) as never,
  );
  mount(<LandingPlans waitlist={false} />);
  expect(await screen.findByRole('heading', { name: 'خطة جديدة' })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'خطة زيادة' })).toBeVisible();
  expect(screen.getByText('مش متاحة بالمدة دي')).toBeVisible();
});
