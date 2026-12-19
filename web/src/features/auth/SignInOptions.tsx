import { useTranslation } from '@/lib/i18n/useTranslation';
import { useMutation } from '@tanstack/react-query';
import { Mail } from 'lucide-react';
import { Link } from 'react-router';
import { ErrorNote } from '@/components/ui/Alert';
import { messageFor, postAuthGoogle, unwrap } from '@/lib/api/client';
import { AppleLogo, GoogleLogo } from './brand-icons';
import { googleSignInEnabled } from './google-config';
import { GoogleButton } from './GoogleButton';
import { useCompleteSignIn } from './use-complete-sign-in';

const provider =
  'flex h-[52px] items-center justify-center gap-2.5 rounded-field px-4 text-body-strong transition-colors lg:h-14 lg:rounded-[16px]';

function Continue({ name }: { name: string }) {
  return (
    <span>
      <span className="lg:hidden">كمّل بـ </span>
      {name}
    </span>
  );
}

/** The ways in besides a text message. Those not built yet lead to a «قريبًا» page. */
export function SignInOptions() {
  const { t: tr } = useTranslation();
  const complete = useCompleteSignIn();
  const google = useMutation({
    mutationFn: async (idToken: string) =>
      complete(await unwrap(postAuthGoogle({ body: { idToken } }))),
  });

  return (
    <div className="flex flex-col gap-3 lg:gap-4">
      <div className="hidden items-center gap-3.5 text-caption-medium text-ink-400 lg:flex">
        <span className="h-px flex-1 bg-line-default" />
        أو كمّل بـ
        <span className="h-px flex-1 bg-line-default" />
      </div>

      <div className="grid gap-2.5 lg:grid-cols-2 lg:gap-3">
        <Link to="/soon/apple" className={`${provider} bg-ink-900 text-white hover:bg-ink-900/90`}>
          <AppleLogo />
          <Continue name="Apple" />
        </Link>
        {googleSignInEnabled ? (
          <GoogleButton
            onCredential={(idToken) => {
              google.mutate(idToken);
            }}
          />
        ) : (
          <Link
            to="/soon/google"
            className={`${provider} border border-line-default bg-bg-surface text-ink-900 hover:bg-bg-soft`}
          >
            <GoogleLogo />
            <Continue name="Google" />
          </Link>
        )}
      </div>
      <ErrorNote message={google.error ? messageFor(google.error) : null} />

      <Link
        to="/soon/email"
        className="flex h-[52px] items-center justify-center gap-2 rounded-field bg-brand-50 text-body-strong text-brand-600 lg:h-auto lg:justify-start lg:gap-1.5 lg:self-start lg:bg-transparent lg:text-ink-900 lg:hover:underline"
      >
        <Mail className="size-[18px] lg:size-4" aria-hidden />
        <span className="lg:hidden">{tr('كمّل بالإيميل')}</span>
        <span className="hidden lg:inline">{tr('سجّل بالإيميل بدل كده')}</span>
      </Link>
    </div>
  );
}
