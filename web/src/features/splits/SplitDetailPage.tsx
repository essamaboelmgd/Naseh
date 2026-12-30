import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { Pencil, Send, X } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageError } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/button-style';
import { Card } from '@/components/ui/Card';
import { PageSpinner } from '@/components/ui/Spinner';
import {
  useDeleteSplit,
  useRegenerateToken,
  useSettleParticipant,
  useSplit,
} from '@/features/debts/hooks';
import { SettleDialog } from '@/features/debts/SettleDialog';
import { Money } from '@/features/finance/Money';
import { MutationError } from '@/features/finance/MutationError';
import { messageFor, type SplitParticipant } from '@/lib/api/client';
import { formatCount, formatDate } from '@/lib/format';
import { RenameSplitDialog } from './RenameSplitDialog';
import { ShareLink } from './ShareLink';
import { shareUrl } from './share-url';
import { SplitItems } from './SplitItems';
import { SplitShares } from './SplitShares';

export function SplitDetailPage() {
  const { t: tr } = useTranslation();
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const detail = useSplit(id);
  const regenerate = useRegenerateToken();
  const settle = useSettleParticipant();
  const remove = useDeleteSplit();
  const [settling, setSettling] = useState<SplitParticipant | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [renaming, setRenaming] = useState(false);

  if (detail.isPending) return <PageSpinner />;
  if (detail.isError) return <PageError message={messageFor(detail.error)} />;
  const split = detail.data;

  const link = shareUrl(split.publicUrlPath);
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`${split.title}: ${link}`)}`;
  const confirmRemove = () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    remove.mutateAsync(split.id).then(
      () => navigate('/splits'),
      () => undefined,
    );
  };

  return (
    <>
      <PageHeader
        title={tr('قسّم فاتورة')}
        description={`${split.title} · ${formatDate(split.occurredAt)}`}
        deskDescription
        action={
          <>
            <Button variant="secondary" icon={<Pencil />} onClick={() => setRenaming(true)}>
              {tr('تعديل الاسم')}
            </Button>
            <Button
              variant="secondary"
              loading={remove.isPending}
              icon={<X />}
              onClick={confirmRemove}
              className={confirmDelete ? 'text-danger-600' : undefined}
            >
              {confirmDelete ? tr('أكيد؟ هيتمسح هو وديونه') : tr('الغي')}
            </Button>
            <a href={whatsapp} target="_blank" rel="noreferrer" className={buttonClass({})}>
              <Send className="size-[18px]" aria-hidden />
              {tr('ابعت للكل')}
            </a>
          </>
        }
      />
      <MutationError error={remove.error} />

      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        <div className="flex flex-col gap-3.5 lg:w-[420px] lg:shrink-0">
          <Card className="flex flex-col gap-4 p-6">
            <span className="text-caption-medium text-ink-600">{tr('إجمالي الفاتورة')}</span>
            <Money value={split.total} currency={split.currency} size="xl" />
            <span className="flex flex-wrap gap-2">
              {split.servicePercent > 0 && (
                <Badge tone="neutral">
                  {formatCount(split.servicePercent)}% {tr('خدمة')}
                </Badge>
              )}
              {split.taxPercent > 0 && (
                <Badge tone="neutral">
                  {formatCount(split.taxPercent)}% {tr('ضريبة')}
                </Badge>
              )}
              {split.account && <Badge tone="neutral">{split.account.name}</Badge>}
            </span>
          </Card>
          <ShareLink
            path={split.publicUrlPath}
            regenerating={regenerate.isPending}
            error={regenerate.error}
            onRegenerate={() => {
              regenerate.mutate(split.id);
            }}
          />
        </div>
        <SplitItems split={split} />
        <SplitShares split={split} onSettle={setSettling} />
      </div>

      {renaming && (
        <RenameSplitDialog id={split.id} title={split.title} onClose={() => setRenaming(false)} />
      )}
      {settling && (
        <SettleDialog
          title={say(`${settling.name} دفع`, `${settling.name} paid`)}
          body={say(
            `هنسجّل إن ${settling.name} دفع نصيبه، ويتقفل الدين اللي عليه.`,
            `We'll record that ${settling.name} paid their share and close their debt.`,
          )}
          confirmLabel={tr('سجّل إنه دفع')}
          pending={settle.isPending}
          error={settle.error}
          onSubmit={(accountId) => {
            settle.mutate(
              { id: split.id, pid: settling.id, accountId },
              {
                onSuccess: () => {
                  setSettling(null);
                },
              },
            );
          }}
          onClose={() => {
            setSettling(null);
            settle.reset();
          }}
        />
      )}
    </>
  );
}
