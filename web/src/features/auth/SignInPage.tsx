import { useMutation } from '@tanstack/react-query';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { useEffect, useState, type SubmitEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { CodeInput } from '@/components/ui/CodeInput';
import { Input } from '@/components/ui/Field';
import { Logo } from '@/components/ui/Logo';
import {
  ApiError,
  messageFor,
  getMe,
  postAuthGoogle,
  postAuthOtpRequest,
  postAuthOtpVerify,
  session,
  unwrap,
  type AuthSession,
} from '@/lib/api/client';
import { formatPhone } from '@/lib/format';
import { BrandPanel } from './BrandPanel';
import { googleSignInEnabled } from './google-config';
import { GoogleButton } from './GoogleButton';
import { useSetMe } from './session-hooks';

type Step = { name: 'phone' } | { name: 'code'; phone: string; resendAt: number };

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

function useCompleteSignIn() {
  const navigate = useNavigate();
  const location = useLocation();
  const setMe = useSetMe();
  return async (auth: AuthSession) => {
    session.signIn(auth);
    setMe(await unwrap(getMe()));
    const from = (location.state as { from?: string } | null)?.from;
    await navigate(auth.user.onboarded ? (from ?? '/') : '/setup', { replace: true });
  };
}

function pendingCode(error: unknown) {
  if (!(error instanceof ApiError) || error.code !== 'RATE_LIMITED') return null;
  const { codeSent, phone, retryAfterSeconds } = error.details ?? {};
  if (codeSent !== true || typeof phone !== 'string' || typeof retryAfterSeconds !== 'number') {
    return null;
  }
  return { phone, retryAfterSeconds };
}

export function SignInPage() {
  const [step, setStep] = useState<Step>({ name: 'phone' });

  return (
    <div className="grid min-h-dvh gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <main className="flex flex-col px-2 py-4 sm:px-8 lg:px-16">
        <header className="flex items-center justify-between">
          <Logo />
          <span className="text-caption-medium text-ink-600" dir="ltr">
            العربية
          </span>
        </header>

        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center gap-8 py-10">
          {step.name === 'phone' ? (
            <PhoneStep
              onSent={(phone, resendInSeconds) => {
                setStep({ name: 'code', phone, resendAt: Date.now() + resendInSeconds * 1000 });
              }}
            />
          ) : (
            <CodeStep
              phone={step.phone}
              resendAt={step.resendAt}
              onBack={() => {
                setStep({ name: 'phone' });
              }}
              onResent={(resendInSeconds) => {
                setStep({ ...step, resendAt: Date.now() + resendInSeconds * 1000 });
              }}
            />
          )}

          <p className="flex items-start gap-2 rounded-sm bg-brand-50 p-4 text-caption text-brand-600">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
            عمرنا ما هنطلب منك باسورد البنك أو رقم الكارت. ناصح بيقرا رسايلك بس، ومش بيحرّك فلوسك.
          </p>
        </div>

        <footer className="text-center text-micro text-ink-400">
          بالدخول انت موافق على الشروط وسياسة الخصوصية.
        </footer>
      </main>
      <BrandPanel />
    </div>
  );
}

function PhoneStep({ onSent }: { onSent: (phone: string, resendInSeconds: number) => void }) {
  const [phone, setPhone] = useState('');
  const complete = useCompleteSignIn();

  const request = useMutation({
    mutationFn: (value: string) => unwrap(postAuthOtpRequest({ body: { phone: value } })),
    onSuccess: (result) => {
      onSent(result.phone, result.resendInSeconds);
    },
    onError: (error) => {
      const pending = pendingCode(error);
      if (pending) onSent(pending.phone, pending.retryAfterSeconds);
    },
  });

  const google = useMutation({
    mutationFn: async (idToken: string) =>
      complete(await unwrap(postAuthGoogle({ body: { idToken } }))),
  });

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    request.mutate(phone);
  };

  const fieldError =
    request.error instanceof ApiError && request.error.code === 'VALIDATION_FAILED'
      ? 'اكتب رقم موبايل مصري صحيح، زي 010 1234 5678'
      : undefined;

  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-h1">أهلاً بيك</h1>
        <p className="text-body text-ink-600">اكتب رقم موبايلك وهنبعتلك كود من 6 أرقام.</p>
      </div>

      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <Input
          label="رقم الموبايل"
          name="phone"
          type="tel"
          dir="ltr"
          inputMode="tel"
          autoComplete="tel-national"
          placeholder="010 1234 5678"
          addon="+20"
          value={phone}
          onChange={(event) => {
            setPhone(event.target.value);
          }}
          error={fieldError}
          autoFocus
          required
        />
        {!fieldError && <ErrorNote message={request.error ? messageFor(request.error) : null} />}
        <Button
          type="submit"
          size="lg"
          block
          loading={request.isPending}
          disabled={phone.trim().length < 10}
        >
          ابعتلي الكود
        </Button>
      </form>

      {googleSignInEnabled && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3 text-caption text-ink-400">
            <span className="h-px flex-1 bg-line-default" />
            أو كمّل بـ
            <span className="h-px flex-1 bg-line-default" />
          </div>
          <GoogleButton
            onCredential={(idToken) => {
              google.mutate(idToken);
            }}
          />
          <ErrorNote message={google.error ? messageFor(google.error) : null} />
        </div>
      )}
    </>
  );
}

interface CodeStepProps {
  phone: string;
  resendAt: number;
  onBack: () => void;
  onResent: (resendInSeconds: number) => void;
}

function CodeStep({ phone, resendAt, onBack, onResent }: CodeStepProps) {
  const [code, setCode] = useState('');
  const secondsLeft = useCountdown(resendAt);
  const complete = useCompleteSignIn();

  const verify = useMutation({
    mutationFn: async (value: string) =>
      complete(await unwrap(postAuthOtpVerify({ body: { phone, code: value } }))),
    onError: () => {
      setCode('');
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
      ? ` فاضلك ${verify.error.details.remainingAttempts} محاولات.`
      : '';

  return (
    <>
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1 self-start text-caption-medium text-ink-600 hover:text-ink-900"
        >
          <ArrowRight className="size-4" aria-hidden />
          غيّر الرقم
        </button>
        <h1 className="text-h1">اكتب الكود</h1>
        <p className="text-body text-ink-600">
          بعتنا كود من 6 أرقام على{' '}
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
          label="كود الدخول"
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
          ادخل
        </Button>
      </form>

      <p className="text-center text-caption text-ink-600">
        {secondsLeft > 0 ? (
          <>
            تقدر تطلب كود تاني بعد <span className="tabular">{secondsLeft}</span> ثانية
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
            ابعت كود جديد
          </button>
        )}
      </p>
    </>
  );
}
