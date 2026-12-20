import { useTranslation } from '@/lib/i18n/useTranslation';
import { useMutation } from '@tanstack/react-query';
import { ChevronDown, ChevronLeft } from 'lucide-react';
import { useState, type SubmitEvent } from 'react';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { FieldShell } from '@/components/ui/Field';
import { ApiError, messageFor, postAuthOtpRequest, unwrap } from '@/lib/api/client';
import { cn } from '@/lib/cn';

function pendingCode(error: unknown) {
  if (!(error instanceof ApiError) || error.code !== 'RATE_LIMITED') return null;
  const { codeSent, phone, retryAfterSeconds } = error.details ?? {};
  if (codeSent !== true || typeof phone !== 'string' || typeof retryAfterSeconds !== 'number') {
    return null;
  }
  return { phone, retryAfterSeconds };
}

export function PhoneStep({
  onSent,
}: {
  onSent: (phone: string, resendInSeconds: number) => void;
}) {
  const { t: tr } = useTranslation();
  const [phone, setPhone] = useState('');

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

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    request.mutate(phone);
  };

  const fieldError =
    request.error instanceof ApiError && request.error.code === 'VALIDATION_FAILED'
      ? 'اكتب رقم موبايل مصري صحيح، زي 010 1234 5678'
      : undefined;

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <FieldShell
        roomy
        label={tr('رقم الموبايل')}
        hint={tr('هنبعتلك كود من 6 أرقام في رسالة.')}
        error={fieldError}
      >
        {({ id, describedBy, invalid }) => (
          <div
            dir="ltr"
            className={cn(
              'flex h-[58px] items-center gap-3 rounded-[16px] border-[1.5px] pr-4 pl-3 transition-shadow',
              invalid
                ? 'border-danger-500 bg-danger-50'
                : 'border-line-default bg-bg-surface focus-within:border-brand-500 focus-within:shadow-[0_0_0_4px_rgb(10_166_102/0.18)]',
            )}
          >
            <span className="flex shrink-0 items-center gap-1.5 rounded-xs bg-bg-soft px-2.5 py-2 text-[15px] font-semibold">
              +20
              <ChevronDown className="size-3.5" aria-hidden />
            </span>
            <input
              id={id}
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              aria-describedby={describedBy}
              aria-invalid={invalid || undefined}
              placeholder="10 1234 5678"
              className="h-full min-w-0 flex-1 bg-transparent text-[17px] font-medium tracking-[0.04em] outline-none placeholder:text-ink-400"
              value={phone}
              onChange={(event) => {
                setPhone(event.target.value);
              }}
              autoFocus
              required
            />
          </div>
        )}
      </FieldShell>
      {!fieldError && <ErrorNote message={request.error ? messageFor(request.error) : null} />}
      <Button
        type="submit"
        size="lg"
        block
        icon={<ChevronLeft className="ltr:rotate-180" aria-hidden />}
        loading={request.isPending}
        disabled={phone.trim().length < 10}
      >
        {tr('ابعتلي الكود')}
      </Button>
    </form>
  );
}
