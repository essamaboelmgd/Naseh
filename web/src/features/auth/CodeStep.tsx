import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { useMutation } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { CodeInput } from '@/components/ui/CodeInput';
import { ApiError, messageFor, postAuthOtpRequest, unwrap } from '@/lib/api/client';
import { formatPhone } from '@/lib/format';
import { useCompleteSignIn } from './use-complete-sign-in';
import { phoneLogin } from './auth-methods-api';
import { FactorPrompt } from './FactorPrompt';

function useCountdown(until: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      window.clearInterval(timer);
    };
  }, [until]);
  return Math.max(0, Math.ceil((until - now) / 1000));
}

interface CodeStepProps {
  phone: string;
  resendAt: number;
  onBack: () => void;
  onResent: (resendInSeconds: number) => void;
}

export function CodeStep({ phone, resendAt, onBack, onResent }: CodeStepProps) {
  const { t: tr } = useTranslation();
  const [code, setCode] = useState('');
  const [needsTotp, setNeedsTotp] = useState(false);
  const secondsLeft = useCountdown(resendAt);
  const complete = useCompleteSignIn();

  const verify = useMutation({
    mutationFn: async (value: string) => complete(await phoneLogin({ phone, code: value })),
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'TOTP_REQUIRED') setNeedsTotp(true);
      else setCode('');
    },
  });

  const resend = useMutation({
    mutationFn: () => unwrap(postAuthOtpRequest({ body: { phone } })),
    onSuccess: (result) => {
      verify.reset();
      onResent(result.resendInSeconds);
    },
  });

  const change = (value: string) => {
    setCode(value);
    if (value.length === 6 && !verify.isPending) verify.mutate(value);
  };

  const remaining =
    verify.error instanceof ApiError && typeof verify.error.details?.remainingAttempts === 'number'
      ? say(
          ` فاضلك ${verify.error.details.remainingAttempts} محاولات.`,
          ` ${verify.error.details.remainingAttempts} attempts left.`,
        )
      : '';

  if (needsTotp)
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-h1">{tr('كود التحقق بخطوتين')}</h1>
        <FactorPrompt
          onBack={onBack}
          onSubmit={async (totp) => complete(await phoneLogin({ phone, code, totp }))}
        />
      </div>
    );

  return (
    <>
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1 self-start text-caption-medium text-ink-600 hover:text-ink-900"
        >
          <ArrowRight className="size-4 ltr:rotate-180" aria-hidden />
          {tr('غيّر الرقم')}
        </button>
        <h1 className="text-h1 lg:text-[44px] lg:leading-[1.1]">{tr('اكتب الكود')}</h1>
        <p className="text-body text-ink-600">
          {tr('بعتنا كود من 6 أرقام على')}{' '}
          <span dir="ltr" className="tabular font-semibold text-ink-900">
            {formatPhone(phone)}
          </span>
        </p>
      </div>

      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          verify.mutate(code);
        }}
      >
        <CodeInput
          label={tr('كود الدخول')}
          value={code}
          onChange={change}
          invalid={verify.isError}
          disabled={verify.isPending}
          autoFocus
        />
        <ErrorNote
          message={
            verify.error
              ? messageFor(verify.error) + remaining
              : resend.error
                ? messageFor(resend.error)
                : null
          }
        />
        <Button
          type="submit"
          size="lg"
          block
          loading={verify.isPending}
          disabled={code.length !== 6}
        >
          {tr('ادخل')}
        </Button>
      </form>

      <p className="text-center text-caption text-ink-600">
        {secondsLeft > 0 ? (
          <>
            {tr('تقدر تطلب كود تاني بعد')} <span className="tabular">{secondsLeft}</span>{' '}
            {tr('ثانية')}
          </>
        ) : (
          <button
            type="button"
            className="font-semibold text-brand-600 hover:underline disabled:opacity-50"
            disabled={resend.isPending}
            onClick={() => {
              resend.mutate();
            }}
          >
            {tr('ابعت كود جديد')}
          </button>
        )}
      </p>
    </>
  );
}
