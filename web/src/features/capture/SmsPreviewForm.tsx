import { useTranslation } from '@/lib/i18n/useTranslation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { controlClass } from '@/components/ui/field-style';
import {
  messageFor,
  type CaptureInput,
  type SmsPreviewInput,
  type SmsPreviewResult,
} from '@/lib/api/client';

export function SmsPreviewForm({
  initialSender,
  initialDate,
  onPreview,
  onCandidate,
  onManual,
}: {
  initialSender: string;
  initialDate: string;
  onPreview: (body: SmsPreviewInput) => Promise<SmsPreviewResult>;
  onCandidate: (candidate: CaptureInput) => void;
  onManual: (sender: string, date: string) => void;
}) {
  const { t: tr } = useTranslation();
  const [sender, setSender] = useState(initialSender);
  const [text, setText] = useState('');
  const [date, setDate] = useState(initialDate);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function changed() {
    setConsent(false);
    setError('');
  }

  async function preview() {
    const time = new Date(date);
    if (!consent || busy) return;
    if (!sender.trim() || !text.trim() || !date || Number.isNaN(time.getTime())) {
      setError(tr('اكتب المرسل والرسالة ووقت الاستلام.'));
      return;
    }
    setBusy(true);
    setError('');
    setConsent(false);
    try {
      const result = await onPreview({
        sender: sender.trim(),
        text: text.trim(),
        receivedAt: time.toISOString(),
      });
      if (result.candidate && result.candidate.source === 'SMS') {
        setText('');
        onCandidate({ ...result.candidate, sender: result.candidate.sender ?? sender.trim() });
      } else {
        setError(
          result.reason === 'AMBIGUOUS'
            ? tr('الرسالة فيها بيانات محتملة لأكتر من عملية. اكتب البيانات يدويًا.')
            : tr('مقدرناش نتعرف على العملية. اكتب البيانات يدويًا.'),
        );
      }
    } catch (failure) {
      setError(messageFor(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-caption text-ink-600">
        {tr(
          'الرسالة هتتبعت للخادم للمعاينة بس، ومش هتتخزن. هتراجع البيانات قبل إضافتها لقائمة المراجعة.',
        )}
      </p>
      <label className="flex flex-col gap-1 text-caption-medium">
        {tr('اسم البنك أو المرسل')}
        <input
          className={controlClass(false)}
          maxLength={80}
          value={sender}
          disabled={busy}
          onChange={(event) => {
            setSender(event.target.value);
            changed();
          }}
        />
      </label>
      <label className="flex flex-col gap-1 text-caption-medium">
        {tr('وقت استلام الرسالة')}
        <input
          className={controlClass(false)}
          type="datetime-local"
          value={date}
          disabled={busy}
          onChange={(event) => {
            setDate(event.target.value);
            changed();
          }}
        />
      </label>
      <label className="flex flex-col gap-1 text-caption-medium">
        {tr('نص الرسالة')}
        <textarea
          className="min-h-28 w-full rounded-field bg-bg-soft p-3"
          dir="auto"
          maxLength={4000}
          value={text}
          disabled={busy}
          onChange={(event) => {
            setText(event.target.value);
            changed();
          }}
        />
      </label>
      <label className="flex items-start gap-2 text-caption">
        <input
          type="checkbox"
          checked={consent}
          disabled={busy}
          onChange={(event) => {
            setConsent(event.target.checked);
          }}
        />
        {tr('أوافق على إرسال نص الرسالة للخادم للمعاينة.')}
      </label>
      {error && (
        <p role="alert" className="text-caption text-danger-600">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          loading={busy}
          disabled={busy || !consent || !sender.trim() || !text.trim() || !date}
          onClick={() => {
            void preview();
          }}
        >
          {tr('اعرض المعاينة')}
        </Button>
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => {
            setText('');
            onManual(sender, date);
          }}
        >
          {tr('اكتب البيانات يدويًا')}
        </Button>
      </div>
    </div>
  );
}
