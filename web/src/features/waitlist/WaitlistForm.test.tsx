import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { choose } from '@/test/choose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { captureCampaign, resetCampaignMemory } from '@/features/marketing/campaign';
import * as api from '@/lib/api/client';
import { WaitlistForm } from './WaitlistForm';

vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  postWaitlist: vi.fn(),
}));

function show() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}
    >
      <WaitlistForm />
    </QueryClientProvider>,
  );
}

const fill = (label: string, value: string) => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};
const send = () => fireEvent.click(screen.getByRole('button', { name: 'احجز مكاني' }));
const answer = (position: number, founder: boolean, alreadyJoined: boolean) =>
  vi.mocked(api.postWaitlist).mockReturnValue(
    Promise.resolve({
      data: { position, founder, alreadyJoined },
      response: new Response(),
    }) as never,
  );
const fillAll = () => {
  fill('الاسم', ' منى ');
  fill('رقم الموبايل', '01012345678');
  fill('الإيميل', 'mona@example.com');
  choose(screen.getByLabelText('المحافظة'), 'الجيزة');
};

beforeEach(() => {
  vi.mocked(api.postWaitlist).mockReset();
  localStorage.clear();
  resetCampaignMemory();
});

describe('waitlist form', () => {
  it('asks for every detail and points at the first one missing', () => {
    show();
    send();
    expect(screen.getByText('اكتب اسمك.')).toBeInTheDocument();
    expect(screen.getByText(/اكتب رقم موبايل مصري صحيح/)).toBeInTheDocument();
    expect(screen.getByText(/اكتب إيميل صحيح/)).toBeInTheDocument();
    expect(screen.getByText('اختار محافظتك.')).toBeInTheDocument();
    expect(screen.getByLabelText('الاسم')).toHaveFocus();
    expect(api.postWaitlist).not.toHaveBeenCalled();
  });

  it.each(['01312345678', '0101234567', '+966512345678', '0221234567'])(
    'refuses %s before sending',
    (phone) => {
      show();
      fillAll();
      fill('رقم الموبايل', phone);
      send();
      expect(screen.getByLabelText('رقم الموبايل')).toHaveFocus();
      expect(api.postWaitlist).not.toHaveBeenCalled();
    },
  );

  it('offers the 27 governorates only', () => {
    show();
    fireEvent.click(screen.getByLabelText('المحافظة'));
    expect(screen.getAllByRole('option')).toHaveLength(27);
  });

  it('sends the details with the campaign and welcomes a founding member', async () => {
    captureCampaign('?utm_source=tiktok&utm_campaign=v1');
    answer(12, true, false);
    show();
    fillAll();
    send();
    expect(await screen.findByRole('heading', { name: 'إنت عضو مؤسس' })).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText(/3 شهور بريميوم مجانًا/)).toBeInTheDocument();
    expect(api.postWaitlist).toHaveBeenCalledWith({
      body: {
        name: 'منى',
        phone: '01012345678',
        email: 'mona@example.com',
        governorate: 'giza',
        source: 'web',
        utmSource: 'tiktok',
        utmCampaign: 'v1',
      },
    });
  });

  it('shows a plain confirmation after the first 500', async () => {
    answer(501, false, false);
    show();
    fillAll();
    send();
    expect(await screen.findByRole('heading', { name: 'اتسجلت في القايمة' })).toBeInTheDocument();
    expect(screen.queryByText(/بريميوم/)).not.toBeInTheDocument();
  });

  it('tells someone who joined before, and lets them invite a friend', async () => {
    answer(3, true, true);
    show();
    fillAll();
    send();
    expect(await screen.findByRole('heading', { name: 'إنت مسجل قبل كده' })).toBeInTheDocument();
    const invite = screen.getByRole('link', { name: 'ابعت لصاحبك على واتساب' });
    const text = new URL(invite.getAttribute('href') ?? '').searchParams.get('text');
    expect(text).toContain('/waitlist/?utm_source=whatsapp');
  });

  it('shows the server message when the details are rejected', async () => {
    vi.mocked(api.postWaitlist).mockReturnValue(
      Promise.resolve({
        error: { error: { code: 'VALIDATION_FAILED', message: 'bad' } },
        response: new Response(null, { status: 400 }),
      }) as never,
    );
    show();
    fillAll();
    send();
    expect(await screen.findByRole('alert')).toHaveTextContent('راجع البيانات');
  });
});
