import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { ErrorNote } from '@/components/ui/Alert';
import { Input } from '@/components/ui/Field';
import { GoogleButton } from '@/features/auth/GoogleButton';
import { googleSignInEnabled } from '@/features/auth/google-config';
import { useMe, useSignOut } from '@/features/auth/session-hooks';
import {
  linkEmail,
  linkGoogle,
  linkPhone,
  requestEmailCode,
} from '@/features/auth/auth-methods-api';
import { ApiError, messageFor, postAuthOtpRequest, unwrap } from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';

type Method = 'email' | 'phone' | 'google';

export function IdentitySettings() {
  const { t } = useTranslation();
  const me = useMe();
  const [method, setMethod] = useState<Method | null>(null);
  return (
    <div className="flex flex-col gap-3 border-t border-line-default py-4">
      <h3 className="text-body-strong">{t('ربط طرق الدخول')}</h3>
      <p className="text-caption text-ink-600">
        <bdi>{me.data?.user.email ?? '—'}</bdi> · <bdi>{me.data?.user.phone ?? '—'}</bdi>
      </p>
      <div className="flex flex-wrap gap-2">
        {(['email', 'phone', 'google'] as const).map((item) => (
          <Button
            key={item}
            size="sm"
            variant="secondary"
            disabled={item === 'google' && !googleSignInEnabled}
            onClick={() => setMethod(item)}
          >
            {t(
              item === 'email'
                ? 'ربط الإيميل'
                : item === 'phone'
                  ? 'ربط رقم الموبايل'
                  : 'ربط Google',
            )}
          </Button>
        ))}
      </div>
      {method && <IdentityDialog key={method} method={method} onClose={() => setMethod(null)} />}
    </div>
  );
}

function IdentityDialog({ method, onClose }: { method: Method; onClose: () => void }) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const signOut = useSignOut();
  const [identifier, setIdentifier] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const title = t(
    method === 'email' ? 'ربط الإيميل' : method === 'phone' ? 'ربط رقم الموبايل' : 'ربط Google',
  );

  const run = async (action: () => Promise<unknown>, linking: boolean) => {
    setBusy(true);
    setError(null);
    setNeedsSignIn(false);
    try {
      await action();
      if (linking) {
        setDone(true);
        void client.invalidateQueries({ queryKey: ['me'] });
      } else setSent(true);
    } catch (reason) {
      if (reason instanceof ApiError && reason.code === 'UNAUTHENTICATED') {
        setNeedsSignIn(true);
        setError(t('سجّل خروج وادخل تاني قبل تغيير إعدادات الأمان.'));
      } else setError(t(messageFor(reason)));
    } finally {
      setBusy(false);
    }
  };
  const submit = () => {
    const value = identifier.trim();
    if (!sent) {
      void run(
        async () =>
          method === 'email'
            ? requestEmailCode(value)
            : unwrap(postAuthOtpRequest({ body: { phone: value } })),
        false,
      );
    } else {
      void run(
        async () => (method === 'email' ? linkEmail(value, code) : linkPhone(value, code)),
        true,
      );
    }
  };
  return (
    <Dialog open title={title} onClose={onClose}>
      <div className="flex flex-col gap-4">
        {done ? (
          <p role="status">{t('تم ربط طريقة الدخول.')}</p>
        ) : method === 'google' ? (
          <GoogleButton
            onCredential={(token) => {
              if (!busy) void run(() => linkGoogle(token), true);
            }}
          />
        ) : (
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            {!sent ? (
              <Input
                label={t(method === 'email' ? 'الإيميل' : 'رقم الموبايل')}
                type={method === 'email' ? 'email' : 'tel'}
                dir="ltr"
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                required
              />
            ) : (
              <>
                <p className="text-caption text-ink-600">
                  <bdi>{identifier}</bdi>
                </p>
                <Input
                  label={t('كود الدخول')}
                  dir="ltr"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  required
                />
              </>
            )}
            <Button
              type="submit"
              loading={busy}
              disabled={busy || (sent ? !/^\d{6}$/.test(code) : !identifier.trim())}
            >
              {t(sent ? 'اربط طريقة الدخول' : 'ابعت الكود')}
            </Button>
            {sent && (
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  setSent(false);
                  setCode('');
                  setError(null);
                }}
              >
                {t('غيّر بيانات الدخول')}
              </Button>
            )}
          </form>
        )}
        <ErrorNote message={error} />
        {needsSignIn && (
          <Button variant="secondary" onClick={() => void signOut().catch(() => undefined)}>
            {t('خروج')}
          </Button>
        )}
        {done && <Button onClick={onClose}>{t('تم')}</Button>}
      </div>
    </Dialog>
  );
}
