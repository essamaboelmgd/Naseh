import { withFinancialKey } from './financial-key';
import { client } from './generated/client.gen';
import { isSuspended, session } from './session';

const NO_RETRY = [
  '/v1/auth/refresh',
  '/v1/auth/otp/',
  '/v1/auth/google',
  '/v1/auth/logout',
  '/v1/auth/password/',
  '/v1/auth/email/',
  '/v1/auth/totp/',
  '/v1/auth/link/',
];

export async function fetchWithRefresh(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const request = new Request(input, init);
  const revision = session.currencyRevision();
  if (
    revision !== null &&
    request.method !== 'GET' &&
    request.method !== 'HEAD' &&
    !request.headers.has('Currency-Revision')
  ) {
    request.headers.set('Currency-Revision', String(revision));
  }
  const path = new URL(request.url).pathname;
  const profileWrite =
    (request.method === 'PATCH' && path.endsWith('/v1/me')) ||
    (request.method === 'POST' && path.endsWith('/v1/me/onboarding'));
  const changesCurrency =
    profileWrite &&
    Boolean(
      (
        (await request
          .clone()
          .json()
          .catch(() => null)) as { currency?: string } | null
      )?.currency,
    );
  if (session.shouldRefresh() && (await session.refresh())) {
    request.headers.set('Authorization', `Bearer ${session.accessToken() ?? ''}`);
  }
  const retry = request.clone();
  let sent = request;
  let response = await fetch(request);

  if (response.status === 401 && !NO_RETRY.some((prefix) => path.startsWith(prefix))) {
    const refreshed = await session.refresh();
    if (refreshed) {
      retry.headers.set('Authorization', `Bearer ${session.accessToken() ?? ''}`);
      sent = retry;
      response = await fetch(retry);
    }
  }

  if (
    response.status === 403 &&
    session.getSnapshot().status === 'signed-in' &&
    sent.headers.get('Authorization') === `Bearer ${session.accessToken() ?? ''}` &&
    (await isSuspended(response))
  )
    await session.endSuspended();

  if (response.ok && changesCurrency) {
    const body = (await response
      .clone()
      .json()
      .catch(() => null)) as { user?: { currencyRevision?: number } } | null;
    if (typeof body?.user?.currencyRevision === 'number')
      session.adoptCurrencyRevision(body.user.currencyRevision);
    await session.refresh();
  }
  if (response.status === 409) {
    const body = (await response
      .clone()
      .json()
      .catch(() => null)) as { error?: { details?: { reason?: string } } } | null;
    if (body?.error?.details?.reason === 'STALE_CURRENCY') await session.refresh();
  }
  return response;
}

client.setConfig({
  baseUrl: session.apiUrl,
  credentials: 'include',
  headers: { 'X-Client': 'web' },
  auth: () => session.accessToken() ?? undefined,
  fetch: (input, init) => withFinancialKey(new Request(input, init), fetchWithRefresh),
});

export * from './generated/sdk.gen';
export type * from './generated/types.gen';
export { unwrap, ApiError, messageFor } from './errors';
export { session } from './session';
