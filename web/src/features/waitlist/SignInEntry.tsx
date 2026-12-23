import { Navigate, useSearchParams } from 'react-router';
import { PageSpinner } from '@/components/ui/Spinner';
import { SignInPage } from '@/features/auth/SignInPage';
import { useWaitlistMode } from './hooks';

/**
 * The sign-in route. In waitlist mode visitors go to the waitlist page; `?existing=1` is an
 * unlinked way in for people who already have an account, such as the team.
 */
export function SignInEntry() {
  const [params] = useSearchParams();
  const { pending, waitlist } = useWaitlistMode();
  if (pending) return <PageSpinner />;
  if (waitlist && !params.has('existing')) return <Navigate to="/waitlist" replace />;
  return <SignInPage />;
}
