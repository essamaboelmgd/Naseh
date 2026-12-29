import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { Check, Info } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { PersonAvatar } from '@/features/debts/PersonAvatar';
import { Money } from '@/features/finance/Money';
import type { SplitDetail, SplitParticipant } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatAmount } from '@/lib/format';

function stateLine(participant: SplitParticipant) {
  if (participant.isMe)
    return { text: say('دفعت الفاتورة', 'Paid the bill'), className: 'text-ink-600' };
  if (participant.settledAt) return { text: say('✓ دفعت', '✓ Paid'), className: 'text-brand-600' };
  if (participant.claimedPaidAt)
    return { text: say('بيقول إنه دفع', 'Says they paid'), className: 'text-info-500' };
  return { text: say('لسه', 'Not yet'), className: 'text-ink-600' };
}

/** What the people who have not paid yet will owe, as the design's note under the shares. */
function owedNote(split: SplitDetail) {
  const owing = split.participants.filter((entry) => !entry.isMe && !entry.settledAt);
  if (!split.paidByMe || owing.length === 0) return null;
  const total = owing.reduce((sum, entry) => sum + entry.share, 0);
  const names = owing.map((entry) => entry.name).join(say(' و', ' and '));
  const englishNames = owing.map((entry) => entry.name).join(' and ');
  return say(
    `هيتسجل لك ${formatAmount(total)} ج.م «ليك» عند ${names}`,
    `You will be owed ${formatAmount(total)} EGP by ${englishNames}`,
  );
}

export function SplitShares({
  split,
  onSettle,
}: {
  split: SplitDetail;
  onSettle: (participant: SplitParticipant) => void;
}) {
  const { t: tr } = useTranslation();
  const note = owedNote(split);
  return (
    <Card className="flex min-w-0 flex-col gap-3.5 p-6 lg:w-[400px] lg:shrink-0">
      <CardHeader title={tr('نصيب كل واحد')} />
      <ul className="flex flex-col gap-4">
        {split.participants.map((participant, slot) => {
          const state = stateLine(participant);
          const canSettle = !participant.isMe && !participant.settledAt;
          return (
            <li
              key={participant.id}
              aria-label={participant.name}
              className="flex flex-wrap items-center gap-3"
            >
              <PersonAvatar person={participant} slot={participant.isMe ? 4 : slot} />
              <span className="flex min-w-[110px] flex-1 flex-col">
                <span className="truncate text-body-strong">
                  {participant.isMe ? tr('انت') : participant.name}
                </span>
                <span className={cn('flex items-center gap-2 text-caption', state.className)}>
                  {state.text}
                  {participant.debtId && (
                    <Link
                      to={`/debts/${participant.debtId}`}
                      className="text-brand-600 hover:underline"
                    >
                      {tr('الدين')}
                    </Link>
                  )}
                </span>
                <Money value={participant.share} currency={split.currency} size="s" />
              </span>
              {canSettle && (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Check className="size-4" />}
                  onClick={() => {
                    onSettle(participant);
                  }}
                >
                  {tr('سجّل إنه دفع')}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      {note && (
        <p className="flex items-center gap-2 rounded-sm bg-bg-soft px-3.5 py-3 text-caption text-ink-900">
          <Info className="size-4 shrink-0 text-ink-600" aria-hidden />
          {note}
        </p>
      )}
    </Card>
  );
}
