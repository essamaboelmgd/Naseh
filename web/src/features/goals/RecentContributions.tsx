import { useTranslation } from '@/lib/i18n/useTranslation';
import { Card } from '@/components/ui/Card';
import { Money } from '@/features/finance/Money';
import { SectionHeader } from '@/features/home/SectionHeader';
import type { RecentGoalContribution } from '@/lib/api/client';
import { GoalIcon } from './GoalIcon';
import { formatDayMonth } from '@/lib/format';
import { say } from '@/lib/i18n/ui-text';

function recentCaption(entry: RecentGoalContribution) {
  const day = formatDayMonth(entry.occurredAt);
  const source = entry.account ? say(`من ${entry.account.name}`, `From ${entry.account.name}`) : '';
  const detail = [entry.note, source].filter(Boolean).join(' ');
  return detail ? `${day} · ${detail}` : day;
}

export function RecentContributions({ items }: { items: RecentGoalContribution[] }) {
  const { t: tr } = useTranslation();
  return (
    <Card className="flex min-w-0 flex-col gap-4 p-5">
      <SectionHeader title={tr('آخر إيداعات في الأهداف')} action={null} />
      {items.length === 0 ? (
        <p className="text-body text-ink-600">{tr('أول ما تضيف فلوس لهدف هتلاقيها هنا.')}</p>
      ) : (
        <ul className="flex flex-col gap-3.5">
          {items.map((entry) => (
            <li key={entry.id} className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <GoalIcon goal={{ icon: entry.goalIcon, tone: entry.goalTone }} />
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-body-strong">{entry.goalName}</span>
                  <span className="truncate text-caption text-ink-600">{recentCaption(entry)}</span>
                </div>
              </div>
              <Money
                value={entry.type === 'DEPOSIT' ? entry.amount : -entry.amount}
                signed
                size="s"
              />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
