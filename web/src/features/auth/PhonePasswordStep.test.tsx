import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/client';
import { PhonePasswordStep } from './PhonePasswordStep';
import { passwordLogin, registerWithPhone } from './auth-methods-api';

const complete = vi.hoisted(() => vi.fn());
vi.mock('./use-complete-sign-in', () => ({ useCompleteSignIn: () => complete }));
vi.mock('./auth-methods-api', () => ({ passwordLogin: vi.fn(), registerWithPhone: vi.fn() }));

function renderStep() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}
    >
      <PhonePasswordStep />
    </QueryClientProvider>,
  );
}

const fill = (phone: string, password: string) => {
  fireEvent.change(screen.getByLabelText('رقم الموبايل'), { target: { value: phone } });
  fireEvent.change(screen.getByLabelText('كلمة المرور'), { target: { value: password } });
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
    vi.mocked(registerWithPhone).mockResolvedValueOnce(
      {} as Awaited<ReturnType<typeof registerWithPhone>>,
    );
    renderStep();
    fireEvent.click(screen.getByRole('button', { name: 'حساب جديد' }));
    fill('01012345678', 'short');
    expect(screen.getByRole('button', { name: 'اعمل الحساب' })).toBeDisabled();
    fill('01012345678', 'a long test password');
    fireEvent.click(screen.getByRole('button', { name: 'اعمل الحساب' }));
    await waitFor(() => expect(complete).toHaveBeenCalled());
    expect(registerWithPhone).toHaveBeenCalledWith('01012345678', 'a long test password');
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
