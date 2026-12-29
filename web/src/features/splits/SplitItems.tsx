import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { Card, CardHeader } from '@/components/ui/Card';
import { PersonAvatar } from '@/features/debts/PersonAvatar';
import type { SplitDetail } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatAmount, formatCount } from '@/lib/format';
import { PERSON_NOUN, countNoun } from '@/lib/plural';

/** «مين أكل إيه؟»: each item with every participant, the ones who had it in full colour. */
export function SplitItems({ split }: { split: SplitDetail }) {
  const { t: tr } = useTranslation();
  const { participants } = split;
  return (
    <Card className="flex min-w-0 flex-1 flex-col gap-3 p-6 max-lg:order-last">
      <CardHeader title={split.items.length > 0 ? tr('مين أكل إيه؟') : tr('التقسيم')} />
      {split.items.length === 0 && (
        <p className="py-4 text-body text-ink-600">
          {say(
            `الفاتورة اتقسّمت بالتساوي على ${countNoun(participants.length, PERSON_NOUN)}.`,
            `The bill was split equally across ${countNoun(participants.length, PERSON_NOUN)}.`,
          )}
        </p>
      )}
      <ul className="flex flex-col">
        {split.items.map((item) => (
          <li
            key={item.id}
            className="flex min-h-[68px] flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-line-default py-3 last:border-b-0"
          >
            <span className="min-w-0 flex-1 text-body-strong max-lg:basis-full lg:truncate">
              {item.name}
              {item.quantity > 1 && ` × ${formatCount(item.quantity)}`}
            </span>
            <span className="tabular text-caption text-ink-600">
              {formatAmount(item.price * item.quantity)} {tr('ج.م')}
            </span>
            <span
              className="flex gap-1.5"
              aria-label={say(
                `اللي أكلوه: ${item.assignees.length}`,
                `Eaten by ${item.assignees.length}`,
              )}
            >
              {participants.map((participant, slot) => (
                <span
                  key={participant.id}
                  className={cn(!item.assignees.includes(participant.id) && 'opacity-25')}
                >
                  <PersonAvatar person={participant} slot={participant.isMe ? 4 : slot} size={32} />
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
