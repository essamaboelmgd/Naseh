import { QueryClient } from '@tanstack/react-query';
import { afterEach, expect, it } from 'vitest';
import { session } from '@/lib/api/client';
import { clearOnSignOut } from './clear-on-sign-out';

afterEach(() => {
  session.clear();
});

it('forgets the loaded data when a session ends by itself', () => {
  const queryClient = new QueryClient();
  const stop = clearOnSignOut(queryClient);
  session.signIn({ accessToken: 'one', accessTokenExpiresIn: 900, user: { id: 'a' } });
  queryClient.setQueryData(['me'], { user: { id: 'a' } });

  session.signIn({ accessToken: 'two', accessTokenExpiresIn: 900, user: { id: 'a' } });
  expect(queryClient.getQueryData(['me'])).toBeDefined();

  session.clear(true);
  expect(queryClient.getQueryData(['me'])).toBeUndefined();
  stop();
});
