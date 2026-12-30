import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Mail, Smartphone } from 'lucide-react';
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
  loadSignInMethods,
  requestEmailCode,
} from '@/features/auth/auth-methods-api';
import { ApiError, messageFor, postAuthOtpRequest, unwrap } from '@/lib/api/client';
import { formatPhone } from '@/lib/format';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { SettingRow } from './SettingRow';

type Method = 'email' | 'phone' | 'google';

const dialogTitle = (method: Method, linked: boolean) => {
  if (method === 'google') return 'ربط Google';
  if (method === 'email') return linked ? 'تغيير الإيميل' : 'إضافة إيميل';
  return linked ? 'تغيير رقم الموبايل' : 'إضافة رقم موبايل';
};

/** What the account signs in with. A change is offered only while the server can confirm it. */
export function IdentitySettings() {
  const { t } = useTranslation();
  const user = useMe().data?.user;
  const methods = useQuery({ queryKey: ['auth-providers'], queryFn: loadSignInMethods }).data;
  const [method, setMethod] = useState<Method | null>(null);
  const [title, setTitle] = useState('');
  const open = (next: Method, linked: boolean) => {
    setMethod(next);
    setTitle(dialogTitle(next, linked));
  };
  const contacts = [
    {
      key: 'phone' as const,
      icon: Smartphone,
      label: 'رقم الموبايل',
      value: formatPhone(user?.phone ?? null),
      changeable: methods?.phoneSignUp === 'otp',
    },
    {
      key: 'email' as const,
      icon: Mail,
      label: 'الإيميل',
      value: user?.email ?? '',
      changeable: methods?.email ?? false,
    },
  ];
  return (
    <div className="border-t border-line-default py-1">
      {contacts.map(({ key, icon, label, value, changeable }) => (
        <SettingRow
          key={key}
          icon={icon}
          title={t(label)}
          note={value ? <bdi dir="ltr">{value}</bdi> : t('مش متضاف')}
        >
          {changeable && (
            <Button
              size="sm"
              variant="secondary"
              aria-label={t(dialogTitle(key, Boolean(value)))}
              onClick={() => open(key, Boolean(value))}
            >
              {t(value ? 'غيّر' : 'ضيف')}
            </Button>
          )}
        </SettingRow>
      ))}
      {methods?.google && googleSignInEnabled && (
        <Button size="sm" variant="secondary" onClick={() => open('google', false)}>
          {t('ربط Google')}
        </Button>
      )}
      {method && (
        <IdentityDialog
          key={method}
          method={method}
          title={t(title)}
          onClose={() => setMethod(null)}
        />
      )}
    </div>
  );
}

function IdentityDialog({
  method,
  title,
  onClose,
}: {
  method: Method;
  title: string;
  onClose: () => void;
}) {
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
