import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { ErrorNote } from '@/components/ui/Alert';
import { Input } from '@/components/ui/Field';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { disableTotp, enableTotp, setPassword, setupTotp } from '@/features/auth/auth-methods-api';
import { useMe, useSignOut } from '@/features/auth/session-hooks';
import { ApiError, messageFor } from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';

type Mode = 'password' | 'setup' | 'disable';

const passwordTitle = (hasPassword = false) =>
  hasPassword ? 'تغيير كلمة المرور' : 'إعداد كلمة المرور';

export function AuthenticationSettings() {
  const { t } = useTranslation();
  const user = useMe().data?.user;
  const [mode, setMode] = useState<Mode | null>(null);
  const actions: [Mode, string][] = [
    ['password', passwordTitle(user?.hasPassword)],
    user?.twoFactor ? ['disable', 'إيقاف تطبيق التحقق'] : ['setup', 'إعداد تطبيق التحقق'],
  ];
  return (
    <div className="flex flex-wrap gap-2 py-3">
      {actions.map(([key, label]) => (
        <Button key={key} size="sm" variant="secondary" onClick={() => setMode(key)}>
          {t(label)}
        </Button>
      ))}
      {mode && <AuthenticationDialog key={mode} mode={mode} onClose={() => setMode(null)} />}
    </div>
  );
}

function AuthenticationDialog({ mode, onClose }: { mode: Mode; onClose: () => void }) {
  const { t } = useTranslation();
  const [password, setPasswordValue] = useState('');
  const [repeat, setRepeat] = useState('');
  const [code, setCode] = useState('');
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [recovery, setRecovery] = useState<string[] | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const signOut = useSignOut();
  const { data: account, refetch: refreshAccount } = useMe();
  const [hadPassword] = useState(account?.user.hasPassword);
  const title = t(
    mode === 'password'
      ? passwordTitle(hadPassword)
      : mode === 'setup'
        ? 'إعداد تطبيق التحقق'
        : 'إيقاف تطبيق التحقق',
  );
  const submit = async () => {
    setError(null);
    setNeedsSignIn(false);
    if (mode === 'password' && password !== repeat) {
      setError(t('كلمتا المرور مش متطابقتين.'));
      return;
    }
    setBusy(true);
    try {
      if (mode === 'password') {
        await setPassword(password);
        void refreshAccount();
        setPasswordValue('');
        setRepeat('');
        setDone(true);
      } else if (mode === 'disable') {
        await disableTotp(code.trim());
        void refreshAccount();
        setCode('');
        setDone(true);
      } else if (!setup) setSetup(await setupTotp());
      else {
        const result = await enableTotp(code.trim());
        void refreshAccount();
        setRecovery(result.recoveryCodes);
        setSetup(null);
        setCode('');
      }
    } catch (reason) {
      if (reason instanceof ApiError && reason.code === 'UNAUTHENTICATED') setNeedsSignIn(true);
      setError(
        reason instanceof ApiError && reason.code === 'UNAUTHENTICATED'
          ? t('سجّل خروج وادخل تاني قبل تغيير إعدادات الأمان.')
          : t(messageFor(reason)),
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open onClose={onClose} title={title}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        {done ? (
          <p role="status">{t('تم حفظ التغيير.')}</p>
        ) : recovery ? (
          <>
            <p>{t('احفظ أكواد الاسترداد في مكان آمن. كل كود يُستخدم مرة واحدة.')}</p>
            <ul dir="ltr" className="grid gap-2 font-mono sm:grid-cols-2">
              {recovery.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </>
        ) : mode === 'password' ? (
          <>
            <PasswordInput
              label={t('كلمة المرور')}
              autoComplete="new-password"
              value={password}
              minLength={10}
              maxLength={128}
              hint={t('استخدم 10 حروف على الأقل.')}
              onChange={(event) => setPasswordValue(event.target.value)}
              required
            />
            <PasswordInput
              label={t('أعد كلمة المرور')}
              autoComplete="new-password"
              value={repeat}
              onChange={(event) => setRepeat(event.target.value)}
              required
            />
          </>
        ) : (
          <>
            {mode === 'setup' && !setup && <p>{t('جهّز تطبيق التحقق قبل بدء الإعداد.')}</p>}
            {setup && (
              <>
                <p>{t('أضف المفتاح ده لتطبيق التحقق، وبعدها اكتب الكود من التطبيق.')}</p>
                <code dir="ltr" className="select-all break-all rounded-sm bg-bg-soft p-3">
                  {setup.secret}
                </code>
              </>
            )}
            {(setup || mode === 'disable') && (
              <Input
                label={t(mode === 'disable' ? 'كود التحقق أو الاسترداد' : 'كود التحقق بخطوتين')}
                dir="ltr"
                autoComplete="one-time-code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                required
              />
            )}
          </>
        )}
        <ErrorNote message={error} />
        {needsSignIn && (
          <Button variant="secondary" onClick={() => void signOut().catch(() => undefined)}>
            {t('خروج')}
          </Button>
        )}
        {done || recovery ? (
          <Button onClick={onClose}>{t('تم')}</Button>
        ) : (
          <Button
            type="submit"
            loading={busy}
            disabled={
              busy ||
              (mode === 'password'
                ? password.length < 10 || !repeat
                : (mode === 'disable' || Boolean(setup)) && !code.trim())
            }
          >
            {t(mode === 'setup' && !setup ? 'التالي' : 'احفظ')}
          </Button>
        )}
      </form>
    </Dialog>
  );
}
