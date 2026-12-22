import { describe, expect, it } from 'vitest';
import { useTestApp } from './harness.js';

const { http } = useTestApp({ NODE_ENV: 'production' });

describe('production sign-in providers', () => {
  it('hides phone and email when delivery is not configured', async () => {
    const response = await http.get('/v1/auth/providers').expect(200);
    expect(response.body).toEqual({
      phone: false,
      phoneSignUp: 'password',
      email: false,
      password: true,
      google: true,
      apple: false,
    });
  });
});

describe('production sign-in providers with demo access', () => {
  const demo = useTestApp({ NODE_ENV: 'production', DEMO_OTP_CODE: '246810' });

  it('keeps phone sign-in visible so demo accounts can sign in', async () => {
    const response = await demo.http.get('/v1/auth/providers').expect(200);
    expect(response.body.phone).toBe(true);
  });
});
