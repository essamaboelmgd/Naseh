import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { linkEmail, requestEmailCode } from '@/features/auth/auth-methods-api';
import { IdentitySettings } from './IdentitySettings';

vi.mock('@/features/auth/auth-methods-api', () => ({
  linkEmail: vi.fn(),
  linkPhone: vi.fn(),
  linkGoogle: vi.fn(),
  requestEmailCode: vi.fn(),
}));
vi.mock('@/features/auth/session-hooks', () => ({
  useMe: () => ({ data: { user: { email: null, phone: null } } }),
  useSignOut: () => vi.fn(),
}));

describe('identity linking', () => {
  it('requests a code before linking the verified email', async () => {
    vi.mocked(requestEmailCode).mockResolvedValueOnce(undefined);
    vi.mocked(linkEmail).mockResolvedValueOnce(undefined);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <IdentitySettings />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'ربط الإيميل' }));
    fireEvent.change(screen.getByLabelText('الإيميل'), { target: { value: 'person@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'ابعت الكود' }));
    const code = await screen.findByLabelText('كود الدخول');
    expect(linkEmail).not.toHaveBeenCalled();
    fireEvent.change(code, { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'اربط طريقة الدخول' }));
    await screen.findByText('تم ربط طريقة الدخول.');
    await waitFor(() => expect(linkEmail).toHaveBeenCalledWith('person@example.com', '123456'));
  });
});
