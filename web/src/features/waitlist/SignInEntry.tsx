import { useSearchParams } from 'react-router';
import { PageSpinner } from '@/components/ui/Spinner';
import { SignInPage } from '@/features/auth/SignInPage';
import { useWaitlistMode } from './hooks';
import { WaitlistPage } from './WaitlistPage';

/** The sign-in route: the waitlist while the server is in waitlist mode, unless the visitor says they have an account. */
export function SignInEntry() {
  const [params] = useSearchParams();
  const { pending, waitlist } = useWaitlistMode();
  if (pending) return <PageSpinner />;
  if (waitlist && !params.has('existing')) return <WaitlistPage />;
  return <SignInPage />;
}
