import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ErrorNote } from '@/components/ui/Alert';
import { Input } from '@/components/ui/Field';
import { messageFor } from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';

export function FactorPrompt({
  onSubmit,
  onBack,
}: {
  onSubmit: (code: string) => Promise<void>;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        setBusy(true);
        setError(null);
        void onSubmit(code.trim())
          .catch((reason: unknown) => setError(t(messageFor(reason))))
          .finally(() => setBusy(false));
      }}
    >
      <p className="text-body text-ink-600">{t('اكتب كود التحقق أو كود الاسترداد للمتابعة.')}</p>
      <Input
        label={t('كود التحقق أو الاسترداد')}
        dir="ltr"
        autoComplete="one-time-code"
        value={code}
        onChange={(event) => setCode(event.target.value)}
        autoFocus
      />
      <ErrorNote message={error} />
      <Button
        type="submit"
        loading={busy}
        disabled={busy || !/^(\d{6}|[a-fA-F0-9]{16})$/.test(code.trim())}
      >
        {t('ادخل')}
      </Button>
      <Button variant="secondary" disabled={busy} onClick={onBack}>
        {t('رجوع')}
      </Button>
    </form>
  );
}
