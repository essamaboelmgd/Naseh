import { useTranslation } from '@/lib/i18n/useTranslation';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import type { SafeToSpend } from '@/lib/api/client';
import { formatAmount, formatWholeAmount } from '@/lib/format';

const NOTES: Partial<Record<SafeToSpend['status'], string>> = {
  TODAY_USED: 'صرفت حصة النهارده بالكامل.',
  OVER: 'صرفك عدّى اللي في الخطة الشهر ده.',
  NO_INCOME: 'ضيف دخلك أو حدّد مرتبك المتوقع عشان نحسبلك.',
};

export function SafeToSpendCard({ safe }: { safe: SafeToSpend }) {
  const { t: tr, dates, currency } = useTranslation();
  const note = NOTES[safe.status];
  const width =
    safe.dailyAllowance > 0
      ? Math.min(100, Math.round((safe.availableToday / safe.dailyAllowance) * 100))
      : 0;
  return (
    <Card className="flex flex-col gap-2.5 p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-caption-medium text-ink-600">{tr('تقدر تصرف النهارده')}</p>
        <Link to="/plan">
          <Badge tone="brand">
            {tr('خطة')} {dates.monthName(safe.period.end)}
          </Badge>
        </Link>
      </div>
      <p className="tabular flex items-baseline gap-2">
        <span dir="ltr" className="text-number-l">
          {formatAmount(safe.availableToday)}
        </span>
        {safe.dailyAllowance > 0 && (
          <span className="text-caption text-ink-600">
            {tr('من')} {formatWholeAmount(safe.dailyAllowance)} {currency('EGP')}
          </span>
        )}
      </p>
      {note ? (
        <p className="text-caption text-ink-600">{tr(note)}</p>
      ) : (
        <div
          role="meter"
          aria-label={tr('المتاح النهارده')}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={width}
          className="h-2 overflow-hidden rounded-pill bg-bg-soft"
        >
          <div className="h-full rounded-pill bg-brand-500" style={{ width: `${width}%` }} />
        </div>
      )}
    </Card>
  );
}
