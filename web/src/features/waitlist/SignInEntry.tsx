import { PageSpinner } from '@/components/ui/Spinner';
import { SignInPage } from '@/features/auth/SignInPage';
import { useWaitlistMode } from './hooks';

/** The sign-in route. Waitlist mode closes new accounts only; people with an account sign in as usual. */
export function SignInEntry() {
  const { pending, waitlist } = useWaitlistMode();
  if (pending) return <PageSpinner />;
  return <SignInPage newAccounts={!waitlist} />;
}
