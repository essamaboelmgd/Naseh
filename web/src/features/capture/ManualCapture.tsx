import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { controlClass } from '@/components/ui/field-style';
import { CURRENCIES } from '@/features/settings/options';
import {
  messageFor,
  type Account,
  type CaptureInput,
  type SmsPreviewInput,
  type SmsPreviewResult,
} from '@/lib/api/client';
import { formatPiastres, parsePounds, toLocalInput, toPoundsText } from '@/lib/format';
import { SmsPreviewForm } from './SmsPreviewForm';
import { sourceLabel } from './source-label';

export type ManualSource = 'SMS' | 'RECEIPT' | 'VOICE';

export function ManualCapture({
  source,
  accounts,
  busy,
  onClose,
  onStage,
  onPreviewSms,
}: {
  source: ManualSource;
  accounts: Account[];
  busy: boolean;
  onClose: () => void;
  onStage: (item: CaptureInput) => Promise<void>;
  onPreviewSms?: (body: SmsPreviewInput) => Promise<SmsPreviewResult>;
}) {
  const [type, setType] = useState<CaptureInput['type']>('EXPENSE');
  const [amount, setAmount] = useState('');
  const [title, setTitle] = useState('');
  const [sender, setSender] = useState('');
  const [accountId, setAccountId] = useState('');
  const [currency, setCurrency] = useState('EGP');
  const [date, setDate] = useState(() => toLocalInput(new Date().toISOString()));
  const [draft, setDraft] = useState<CaptureInput | null>(null);
  const [error, setError] = useState('');
  const [pasting, setPasting] = useState(false);
  const [externalId, setExternalId] = useState<string | undefined>();
  const [originalTime, setOriginalTime] = useState<{ input: string; iso: string } | null>(null);
  const account = accounts.find((entry) => entry.id === accountId && !entry.archived);
  const unit = account?.currency ?? currency;

  function review() {
    const piastres = parsePounds(amount);
    const time = new Date(date);
    if (
      !piastres ||
      !Number.isSafeInteger(piastres) ||
      !date ||
      Number.isNaN(time.getTime()) ||
      (source === 'SMS' && !sender.trim())
    ) {
      setError('راجع المبلغ والتاريخ واسم البنك لو دي رسالة.');
      return;
    }
    setError('');
    setDraft({
      source,
      type,
      amount: piastres,
      currency: unit,
      occurredAt: originalTime?.input === date ? originalTime.iso : time.toISOString(),
      ...(title.trim() ? { title: title.trim() } : {}),
      ...(source === 'SMS' ? { sender: sender.trim() } : {}),
      ...(account ? { accountId: account.id } : {}),
      ...(externalId ? { externalId } : {}),
    });
  }

  function applyCandidate(candidate: CaptureInput) {
    const input = toLocalInput(candidate.occurredAt);
    setType(candidate.type);
    setAmount(toPoundsText(candidate.amount));
    setTitle(candidate.title ?? '');
    setSender(candidate.sender ?? sender);
    setAccountId(candidate.accountId ?? '');
    setCurrency(candidate.currency);
    setDate(input);
    setOriginalTime({ input, iso: candidate.occurredAt });
    setExternalId(candidate.externalId);
    setError('');
    setPasting(false);
  }

  async function stage() {
    if (!draft) return;
    setError('');
    try {
      await onStage(draft);
    } catch (failure) {
      setError(messageFor(failure));
    }
  }

  return (
    <Dialog
      open
      title={`ضيف ${sourceLabel(source)} يدويًا`}
      onClose={onClose}
      footer={
        pasting ? undefined : draft ? (
          <>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => {
                setDraft(null);
                setError('');
              }}
            >
              عدّل البيانات
            </Button>
            <Button
              loading={busy}
              onClick={() => {
                void stage();
              }}
            >
              وافق وضيف للمراجعة
            </Button>
          </>
        ) : (
          <Button onClick={review}>راجع البيانات</Button>
        )
      }
    >
      {pasting && onPreviewSms ? (
        <SmsPreviewForm
          initialSender={sender}
          initialDate={date}
          onPreview={onPreviewSms}
          onCandidate={applyCandidate}
          onManual={(nextSender, nextDate) => {
            setSender(nextSender);
            setDate(nextDate);
            setExternalId(undefined);
            setOriginalTime(null);
            setError('');
            setPasting(false);
          }}
        />
      ) : draft ? (
        <div className="flex flex-col gap-3 text-body">
          <p>راجع البيانات دي قبل إرسالها لقائمة المراجعة. التسجيل في حسابك يحتاج تأكيد تاني.</p>
          <p className="text-body-strong">
            {draft.title || sourceLabel(source)} · {draft.type === 'EXPENSE' ? 'مصروف' : 'دخل'}
          </p>
          <p>
            <bdi>{formatPiastres(draft.amount, draft.currency)}</bdi> · {date.replace('T', ' ')}
          </p>
          {draft.sender && <p>البنك: {draft.sender}</p>}
          <p>الحساب: {account?.name ?? 'هتختاره وقت التسجيل'}</p>
          {error && (
            <p role="alert" className="text-danger-500">
              {error}
            </p>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-caption text-ink-600">راجع البيانات قبل إضافتها لقائمة المراجعة.</p>
          {originalTime && (
            <p className="text-caption text-brand-600">
              دي بيانات المعاينة. تقدر تعدّل أي حقل قبل إضافتها.
            </p>
          )}
          {source === 'SMS' && onPreviewSms && (
            <Button
              variant="secondary"
              className="self-start"
              onClick={() => {
                setError('');
                setPasting(true);
              }}
            >
              الصق رسالة للمعاينة
            </Button>
          )}
          <label className="flex flex-col gap-1 text-caption-medium">
            النوع
            <select
              className={controlClass(false)}
              value={type}
              onChange={(event) => {
                setType(event.target.value as CaptureInput['type']);
              }}
            >
              <option value="EXPENSE">مصروف</option>
              <option value="INCOME">دخل</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-caption-medium">
            المبلغ
            <input
              className={controlClass(false)}
              inputMode="decimal"
              value={amount}
              onChange={(event) => {
                setAmount(event.target.value);
              }}
            />
          </label>
          <label className="flex flex-col gap-1 text-caption-medium">
            التاريخ والوقت
            <input
              className={controlClass(false)}
              type="datetime-local"
              value={date}
              onChange={(event) => {
                setDate(event.target.value);
              }}
            />
          </label>
          <label className="flex flex-col gap-1 text-caption-medium">
            الوصف (اختياري)
            <input
              className={controlClass(false)}
              maxLength={60}
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
              }}
            />
          </label>
          {source === 'SMS' && (
            <label className="flex flex-col gap-1 text-caption-medium">
              اسم البنك أو المرسل
              <input
                className={controlClass(false)}
                maxLength={80}
                value={sender}
                onChange={(event) => {
                  setSender(event.target.value);
                }}
              />
            </label>
          )}
          <label className="flex flex-col gap-1 text-caption-medium">
            الحساب (اختياري)
            <select
              className={controlClass(false)}
              value={accountId}
              onChange={(event) => {
                setAccountId(event.target.value);
              }}
            >
              <option value="">اختاره وقت التسجيل</option>
              {accounts
                .filter((entry) => !entry.archived)
                .map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.name} · {entry.currency}
                  </option>
                ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-caption-medium">
            العملة
            <select
              className={controlClass(false)}
              value={unit}
              disabled={Boolean(account)}
              onChange={(event) => {
                setCurrency(event.target.value);
              }}
            >
              {CURRENCIES.map((entry) => (
                <option key={entry.value} value={entry.value}>
                  {entry.label}
                </option>
              ))}
              {!CURRENCIES.some((entry) => entry.value === unit) && (
                <option value={unit}>{unit}</option>
              )}
            </select>
          </label>
          {error && (
            <p role="alert" className="text-caption text-danger-500">
              {error}
            </p>
          )}
        </div>
      )}
    </Dialog>
  );
}
