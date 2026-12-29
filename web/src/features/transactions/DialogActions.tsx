import { useTranslation } from '@/lib/i18n/useTranslation';
import { Camera, Check, MessageSquare, Mic } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/button-style';
import { currencyLabel } from '@/features/finance/labels';
import { draftCopy } from '@/features/offline/draft-copy';
import { formatAmount } from '@/lib/format';
import { say } from '@/lib/i18n/ui-text';
import type { TransactionForm } from './use-transaction-form';

const CAPTURE = [
  { label: 'صوت', icon: Mic, source: 'voice' },
  { label: 'إيصال', icon: Camera, source: 'receipt' },
  { label: 'رسالة', icon: MessageSquare, source: 'sms' },
];

/** Shortcuts to the capture review flow. */
export function CaptureShortcuts({ onClose }: { onClose: () => void }) {
  const { t: tr } = useTranslation();
  return (
    <div className="grid grid-cols-3 gap-2.5 sm:hidden">
      {CAPTURE.map((item) => (
        <Link
          key={item.label}
          to={`/capture?source=${item.source}`}
          onClick={onClose}
          className={buttonClass({ variant: 'soft' })}
        >
          <item.icon className="size-[18px]" aria-hidden />
          {tr(item.label)}
        </Link>
      ))}
    </div>
  );
}

export function DialogActions({ form, onClose }: { form: TransactionForm; onClose: () => void }) {
  const { t: translateCopy } = useTranslation();
  const { editing, amount, from, saving, submit, draft, saveDraft, online, canSaveDraft, english } =
    form;
  const label = editing ? say('احفظ التعديل', 'Save changes') : say('سجّل', 'Record');
  return (
    <>
      <span className="me-auto text-caption text-ink-400 max-sm:hidden">
        {english ? 'Esc to cancel · Enter to save' : translateCopy('للإلغاء Esc · للحفظ Enter')}
      </span>
      <Button variant="secondary" size="lg" className="max-sm:hidden" onClick={onClose}>
        {english ? 'Cancel' : translateCopy('إلغاء')}
      </Button>
      {canSaveDraft && (
        <Button
          variant="secondary"
          size="lg"
          loading={draft.isPending}
          disabled={saving.isPending || draft.isPending}
          onClick={saveDraft}
        >
          {draftCopy(english).saveDraft}
        </Button>
      )}
      <Button
        size="lg"
        className="max-sm:w-full"
        aria-label={label}
        icon={<Check />}
        loading={saving.isPending}
        disabled={!online || saving.isPending || draft.isPending}
        onClick={submit}
      >
        {label}
        {!editing && amount !== null && (
          <span className="sm:hidden">
            {formatAmount(amount)} {currencyLabel(from?.currency ?? 'EGP')}
          </span>
        )}
      </Button>
    </>
  );
}
