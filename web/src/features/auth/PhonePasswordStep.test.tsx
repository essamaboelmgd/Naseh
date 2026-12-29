import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/client';
import { PhonePasswordStep } from './PhonePasswordStep';
import { passwordLogin, registerWithPassword } from './auth-methods-api';

const complete = vi.hoisted(() => vi.fn());
vi.mock('./use-complete-sign-in', () => ({ useCompleteSignIn: () => complete }));
vi.mock('./auth-methods-api', () => ({ passwordLogin: vi.fn(), registerWithPassword: vi.fn() }));

function renderStep() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}
    >
      <PhonePasswordStep />
    </QueryClientProvider>,
  );
}

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const fill = (identifier: string, password: string) => {
  type('رقم الموبايل أو الإيميل', identifier);
  type('كلمة المرور', password);
};

beforeEach(() => vi.clearAllMocks());

describe('phone and password sign-in', () => {
  it('signs in with the number and password', async () => {
    vi.mocked(passwordLogin).mockResolvedValueOnce({} as Awaited<ReturnType<typeof passwordLogin>>);
    renderStep();
    fill('01012345678', 'a long test password');
    fireEvent.click(screen.getByRole('button', { name: 'ادخل' }));
    await waitFor(() => expect(complete).toHaveBeenCalled());
    expect(passwordLogin).toHaveBeenCalledWith({
      identifier: '01012345678',
      password: 'a long test password',
    });
  });

  it('creates an account and checks the password length first', async () => {
    vi.mocked(registerWithPassword).mockResolvedValueOnce(
      {} as Awaited<ReturnType<typeof registerWithPassword>>,
    );
    renderStep();
    fireEvent.click(screen.getByRole('button', { name: 'حساب جديد' }));
    type('رقم الموبايل', '01012345678');
    type('الإيميل', 'mona@example.com');
    type('كلمة المرور', 'short');
    fireEvent.click(screen.getByRole('button', { name: 'اعمل الحساب' }));
    expect(screen.getByLabelText('كلمة المرور')).toBeInvalid();
    expect(registerWithPassword).not.toHaveBeenCalled();
    type('كلمة المرور', 'a long test password');
    fireEvent.click(screen.getByRole('button', { name: 'اعمل الحساب' }));
    await waitFor(() => expect(complete).toHaveBeenCalled());
    expect(registerWithPassword).toHaveBeenCalledWith({
      phone: '01012345678',
      email: 'mona@example.com',
      password: 'a long test password',
    });
  });

  it('says so when the number or email already has an account', async () => {
    vi.mocked(registerWithPassword).mockRejectedValueOnce(
      new ApiError(409, 'CONFLICT', '', { reason: 'ACCOUNT_EXISTS' }),
    );
    renderStep();
    fireEvent.click(screen.getByRole('button', { name: 'حساب جديد' }));
    type('رقم الموبايل', '01012345678');
    type('الإيميل', 'mona@example.com');
    type('كلمة المرور', 'a long test password');
    fireEvent.click(screen.getByRole('button', { name: 'اعمل الحساب' }));
    expect(await screen.findByText(/عليه حساب قبل كده/)).toBeInTheDocument();
  });

  it('signs in with an email and asks for the second step when it is on', async () => {
    vi.mocked(passwordLogin)
      .mockRejectedValueOnce(new ApiError(401, 'TOTP_REQUIRED', ''))
      .mockResolvedValueOnce({} as Awaited<ReturnType<typeof passwordLogin>>);
    renderStep();
    fill('mona@example.com', 'a long test password');
    fireEvent.click(screen.getByRole('button', { name: 'ادخل' }));
    fireEvent.change(await screen.findByLabelText('كود التحقق أو الاسترداد'), {
      target: { value: '123456' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'ادخل' }));
    await waitFor(() => expect(complete).toHaveBeenCalled());
    expect(passwordLogin).toHaveBeenLastCalledWith({
      identifier: 'mona@example.com',
      password: 'a long test password',
      totp: '123456',
    });
  });

  it('tells a locked-out user how long to wait', async () => {
    vi.mocked(passwordLogin).mockRejectedValueOnce(
      new ApiError(429, 'SIGN_IN_LOCKED', '', { retryAfterSeconds: 900 }),
    );
    renderStep();
    fill('01012345678', 'wrong password');
    fireEvent.click(screen.getByRole('button', { name: 'ادخل' }));
    expect(await screen.findByText('جرّبت كتير. استنى 15 دقيقة وجرّب تاني.')).toBeTruthy();
  });
});
