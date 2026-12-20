import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/client';
import { CredentialsStep } from './CredentialsStep';
import { passwordLogin, requestEmailCode, verifyEmailCode } from './auth-methods-api';

const complete = vi.hoisted(() => vi.fn());
vi.mock('./use-complete-sign-in', () => ({ useCompleteSignIn: () => complete }));
vi.mock('./auth-methods-api', () => ({
  passwordLogin: vi.fn(),
  requestEmailCode: vi.fn(),
  verifyEmailCode: vi.fn(),
}));

function renderStep(method: 'password' | 'email') {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}
    >
      <CredentialsStep method={method} onBack={vi.fn()} />
    </QueryClientProvider>,
  );
}

beforeEach(() => vi.clearAllMocks());

describe('credential sign-in', () => {
  it('retries password login with the requested second factor', async () => {
    vi.mocked(passwordLogin).mockRejectedValueOnce(new ApiError(403, 'TOTP_REQUIRED', ''));
    vi.mocked(passwordLogin).mockResolvedValueOnce({} as Awaited<ReturnType<typeof passwordLogin>>);
    renderStep('password');
    fireEvent.change(screen.getByLabelText('الإيميل أو رقم الموبايل'), {
      target: { value: 'test@example.com' },
    });
    fireEvent.change(screen.getByLabelText('كلمة المرور'), { target: { value: 'password1234' } });
    fireEvent.click(screen.getByRole('button', { name: 'ادخل' }));
    await screen.findByText('استخدم كود الاسترداد');
    fireEvent.click(screen.getByText('استخدم كود الاسترداد'));
    fireEvent.change(screen.getByLabelText('كود الاسترداد'), {
      target: { value: '0123456789abcdef' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'ادخل' }));
    await waitFor(() => expect(complete).toHaveBeenCalled());
    expect(passwordLogin).toHaveBeenLastCalledWith({
      identifier: 'test@example.com',
      password: 'password1234',
      totp: '0123456789abcdef',
    });
  });

  it('retains the email code when a second factor is required', async () => {
    vi.mocked(requestEmailCode).mockResolvedValueOnce(undefined);
    vi.mocked(verifyEmailCode).mockRejectedValueOnce(new ApiError(403, 'TOTP_REQUIRED', ''));
    vi.mocked(verifyEmailCode).mockResolvedValueOnce(
      {} as Awaited<ReturnType<typeof verifyEmailCode>>,
    );
    renderStep('email');
    fireEvent.change(screen.getByLabelText('الإيميل'), { target: { value: 'test@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'ابعت الكود' }));
    await screen.findByText('اكتب الكود اللي وصلك على الإيميل.');
    const digits = screen.getAllByRole('textbox');
    digits.forEach((input, index) =>
      fireEvent.change(input, { target: { value: String(index + 1) } }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'ادخل' }));
    const factor = await screen.findByLabelText('كود التحقق أو الاسترداد');
    fireEvent.change(factor, { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'ادخل' }));
    await waitFor(() => expect(complete).toHaveBeenCalled());
    expect(verifyEmailCode).toHaveBeenLastCalledWith('test@example.com', '123456', '123456');
  });
});
