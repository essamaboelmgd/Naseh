import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { linkEmail, loadSignInMethods, requestEmailCode } from '@/features/auth/auth-methods-api';
import { IdentitySettings } from './IdentitySettings';

vi.mock('@/features/auth/auth-methods-api', () => ({
  linkEmail: vi.fn(),
  linkPhone: vi.fn(),
  linkGoogle: vi.fn(),
  requestEmailCode: vi.fn(),
  loadSignInMethods: vi.fn(),
}));
vi.mock('@/features/auth/session-hooks', () => ({
  useMe: () => ({ data: { user: { email: null, phone: '+201000000000' } } }),
  useSignOut: () => vi.fn(),
}));

const methods = {
  phone: true,
  phoneSignUp: 'password' as const,
  email: false,
  password: true,
  google: false,
  apple: false,
};

describe('identity linking', () => {
  it('shows the number the way people write it and offers nothing that cannot work', async () => {
    vi.mocked(loadSignInMethods).mockResolvedValueOnce(methods);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <IdentitySettings />
      </QueryClientProvider>,
    );
    expect(screen.getByText('010 0000 0000')).toHaveAttribute('dir', 'ltr');
    expect(screen.getByText('مش متضاف')).toBeVisible();
    await waitFor(() => expect(loadSignInMethods).toHaveBeenCalled());
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('requests a code before linking the verified email', async () => {
    vi.mocked(loadSignInMethods).mockResolvedValueOnce({ ...methods, email: true });
    vi.mocked(requestEmailCode).mockResolvedValueOnce(undefined);
    vi.mocked(linkEmail).mockResolvedValueOnce(undefined);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <IdentitySettings />
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'إضافة إيميل' }));
    fireEvent.change(screen.getByRole('textbox', { name: /^الإيميل/ }), {
      target: { value: 'person@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'ابعت الكود' }));
    const code = await screen.findByLabelText('كود الدخول');
    expect(linkEmail).not.toHaveBeenCalled();
    fireEvent.change(code, { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'اربط طريقة الدخول' }));
    await screen.findByText('تم ربط طريقة الدخول.');
    await waitFor(() => expect(linkEmail).toHaveBeenCalledWith('person@example.com', '123456'));
  });
});
