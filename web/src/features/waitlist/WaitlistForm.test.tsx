import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '@/lib/api/client';
import { WaitlistForm } from './WaitlistForm';

vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  postWaitlist: vi.fn(),
}));

const identity = (text: string) => text;

function show() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}
    >
      <WaitlistForm t={identity} />
    </QueryClientProvider>,
  );
}

const fill = (label: string, value: string) => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

beforeEach(() => {
  vi.mocked(api.postWaitlist).mockReset();
});

describe('waitlist form', () => {
  it('needs a name and a phone before it can be sent', () => {
    show();
    const submit = screen.getByRole('button', { name: 'انضم لقايمة الانتظار' });
    expect(submit).toBeDisabled();
    fill('الاسم', 'منى');
    expect(submit).toBeDisabled();
    fill('رقم الموبايل', '01012345678');
    expect(submit).toBeEnabled();
  });

  it('sends the details and shows the position', async () => {
    vi.mocked(api.postWaitlist).mockReturnValue(
      Promise.resolve({ data: { position: 12 }, response: new Response() }) as never,
    );
    show();
    fill('الاسم', ' منى ');
    fill('رقم الموبايل', '01012345678');
    fill('الإيميل (اختياري)', 'mona@example.com');
    fireEvent.click(screen.getByRole('button', { name: 'انضم لقايمة الانتظار' }));
    expect(await screen.findByText('اتسجلت في القايمة')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('هنبعتلك أول ما نفتح.')).toBeInTheDocument();
    expect(api.postWaitlist).toHaveBeenCalledWith({
      body: { name: 'منى', phone: '01012345678', email: 'mona@example.com', source: 'web' },
    });
  });

  it('shows the server message when the number is rejected', async () => {
    vi.mocked(api.postWaitlist).mockReturnValue(
      Promise.resolve({
        error: { error: { code: 'VALIDATION_FAILED', message: 'bad' } },
        response: new Response(null, { status: 400 }),
      }) as never,
    );
    show();
    fill('الاسم', 'منى');
    fill('رقم الموبايل', '12345678901');
    fireEvent.click(screen.getByRole('button', { name: 'انضم لقايمة الانتظار' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('راجع البيانات');
  });
});
