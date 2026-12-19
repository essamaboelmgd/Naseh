import { withFinancialKey } from './financial-key';
import { client } from './generated/client.gen';
import { session } from './session';

const NO_RETRY = ['/v1/auth/refresh', '/v1/auth/otp/', '/v1/auth/google', '/v1/auth/logout'];

export async function fetchWithRefresh(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const request = new Request(input, init);
  if (session.shouldRefresh() && (await session.refresh())) {
    request.headers.set('Authorization', `Bearer ${session.accessToken() ?? ''}`);
  }
  const retry = request.clone();
  const response = await fetch(request);

  const path = new URL(request.url).pathname;
  if (response.status !== 401 || NO_RETRY.some((prefix) => path.startsWith(prefix)))
    return response;

  const refreshed = await session.refresh();
  if (!refreshed) return response;
  retry.headers.set('Authorization', `Bearer ${session.accessToken() ?? ''}`);
  return fetch(retry);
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
