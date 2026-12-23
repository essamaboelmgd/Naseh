import { useTranslation } from '@/lib/i18n/useTranslation';
import { Link } from 'react-router';
import { Card, CardHeader } from '@/components/ui/Card';
import { IconBadge } from '@/features/finance/icons';
import { Money } from '@/features/finance/Money';
import { KIND_ICON, KIND_TONE } from '@/features/recurring/kind-icons';
import { dueLabel } from '@/features/recurring/recurring-labels';
import type { Dashboard } from '@/lib/api/client';
import { cn } from '@/lib/cn';

export function UpcomingCard({ items }: { items: Dashboard['upcoming'] }) {
  const { t: tr, locale: uiLocale } = useTranslation();
  return (
    <Card className="p-5">
      <CardHeader
        title={tr('مدفوعات جاية')}
        action={
          <Link to="/recurring" className="text-caption-medium text-brand-600 hover:underline">
            {items.length > 0 ? tr('ادفع أو شوف الكل') : tr('ضيف دفعة')}
          </Link>
        }
      />
      {items.length === 0 ? (
        <p className="mt-4 text-body text-ink-600">
          {tr('مفيش فواتير أو أقساط جاية. ضيفها وهنفكّرك قبل ميعادها.')}
        </p>
      ) : (
        <ul className="mt-4 flex flex-col gap-4">
          {items.map((item) => (
            <li key={item.id} className="flex items-center gap-3">
              <IconBadge icon={KIND_ICON[item.kind]} tone={KIND_TONE[item.kind]} size="sm" />
              <div className="flex min-w-0 flex-1 flex-col">
                <Link to={`/recurring/${item.id}`} className="truncate text-body-strong">
                  {item.name}
                </Link>
                <span
                  className={cn(
                    'text-caption',
                    item.status === 'OVERDUE' ? 'text-danger-500' : 'text-ink-600',
                  )}
                >
                  {dueLabel(item.daysUntilDue, uiLocale)}
                </span>
              </div>
              <Money value={item.amount} currency={item.currency} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
