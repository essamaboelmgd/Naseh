import { describe, expect, it } from 'vitest';
import { ApiError, messageFor, toApiError, unwrap } from './errors';

describe('api errors', () => {
  it('reads the server error envelope', () => {
    const error = toApiError(
      { error: { code: 'OTP_INVALID', message: 'Wrong code', details: { remainingAttempts: 2 } } },
      400,
    );
    expect(error).toMatchObject({
      status: 400,
      code: 'OTP_INVALID',
      details: { remainingAttempts: 2 },
    });
  });

  it('gives Egyptian Arabic messages, with the wait time for rate limits', () => {
    expect(messageFor(new ApiError(429, 'RATE_LIMITED', '', { retryAfterSeconds: 42 }))).toBe(
      'استنى 42 ثانية وجرّب تاني.',
    );
    expect(messageFor(new ApiError(400, 'OTP_EXPIRED', ''))).toContain('اطلب كود جديد');
    expect(messageFor(new Error('boom'))).toBe('حصلت مشكلة. جرّب تاني.');
  });

  it('tells a locked-out user how many minutes to wait', () => {
    const locked = (seconds: number) =>
      messageFor(new ApiError(429, 'SIGN_IN_LOCKED', '', { retryAfterSeconds: seconds }));
    expect(locked(900)).toBe('جرّبت كتير. استنى 15 دقيقة وجرّب تاني.');
    expect(locked(61)).toBe('جرّبت كتير. استنى 2 دقيقة وجرّب تاني.');
    expect(locked(5)).toBe('جرّبت كتير. استنى دقيقة وجرّب تاني.');
    expect(messageFor(new ApiError(429, 'SIGN_IN_LOCKED', ''))).toBe(
      'جرّبت كتير. استنى شوية وجرّب تاني.',
    );
  });

  it('explains that a phone needs a code once SMS works', () => {
    expect(
      messageFor(new ApiError(403, 'FORBIDDEN', '', { reason: 'PHONE_OTP_REQUIRED' })),
    ).toContain('كود');
  });

  it('unwraps data and throws on errors', async () => {
    const ok = new Response(null, { status: 200 });
    await expect(unwrap(Promise.resolve({ data: { a: 1 }, response: ok }))).resolves.toEqual({
      a: 1,
    });

    const bad = new Response(null, { status: 403 });
    await expect(
      unwrap(
        Promise.resolve({ error: { error: { code: 'FORBIDDEN', message: 'no' } }, response: bad }),
      ),
    ).rejects.toMatchObject({ code: 'FORBIDDEN', status: 403 });

    await expect(unwrap(Promise.reject(new TypeError('offline')))).rejects.toMatchObject({
      code: 'NETWORK',
    });
  });
});
