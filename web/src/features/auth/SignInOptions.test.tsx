import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SignInMethods } from './auth-methods-api';
import { SignInOptions } from './SignInOptions';

const config = vi.hoisted(() => ({ googleSignInEnabled: false }));
vi.mock('./google-config', () => config);
vi.mock('./GoogleButton', () => ({ GoogleButton: () => <button type="button">Google</button> }));
vi.mock('./use-complete-sign-in', () => ({ useCompleteSignIn: () => vi.fn() }));

const none: SignInMethods = {
  phone: false,
  phoneSignUp: 'password',
  email: false,
  password: true,
  google: false,
  apple: false,
};

function show(methods: Partial<SignInMethods>, passwordShown = true) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <SignInOptions
        methods={{ ...none, ...methods }}
        passwordShown={passwordShown}
        onMethod={vi.fn()}
      />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  config.googleSignInEnabled = false;
});

describe('quick sign-in options', () => {
  it('shows nothing when no provider is set up', () => {
    expect(show({}).container).toBeEmptyDOMElement();
  });

  it('hides Google until both the server and this build have its client ID', () => {
    const { unmount } = show({ google: true });
    expect(screen.queryByRole('button', { name: 'Google' })).not.toBeInTheDocument();
    unmount();
    config.googleSignInEnabled = true;
    const second = show({ google: false });
    expect(screen.queryByRole('button', { name: 'Google' })).not.toBeInTheDocument();
    second.unmount();
    show({ google: true });
    expect(screen.getByRole('button', { name: 'Google' })).toBeInTheDocument();
  });

  it('offers a password only when the main form does not ask for one', () => {
    show({ email: true }, false);
    expect(screen.getByRole('button', { name: 'كمّل بالإيميل' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'الدخول بكلمة المرور' })).toBeInTheDocument();
  });
});
