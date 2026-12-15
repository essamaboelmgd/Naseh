import { useQuery } from '@tanstack/react-query';
import { Bell, ChevronDown, Plus } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/Button';
import { FINANCE } from '@/features/finance/hooks';
import { getTransactions, unwrap } from '@/lib/api/client';
import { formatCount, formatMonth } from '@/lib/format';

function greeting(hour: number) {
  if (hour < 12) return 'صباح الخير';
  if (hour < 18) return 'نهارك سعيد';
  return 'مساء الخير';
}

function recordedToday(count: number) {
  if (count === 0) return 'لسه مسجلتش حاجة النهارده';
  if (count === 1) return 'سجّلت عملية واحدة النهارده';
  if (count === 2) return 'سجّلت عمليتين النهارده';
  return `سجّلت ${formatCount(count)} ${count <= 10 ? 'عمليات' : 'عملية'} النهارده`;
}

function useTodayCount() {
  const from = new Date(new Date().setHours(0, 0, 0, 0)).toISOString();
  return useQuery({
    queryKey: [FINANCE, 'today-count', from],
    queryFn: () => unwrap(getTransactions({ query: { from, pageSize: 1 } })),
  });
}

export function HomeHeader({ name, onRecord }: { name: string; onRecord?: (() => void) | null }) {
  const today = useTodayCount();
  const title = `${greeting(new Date().getHours())} يا ${name}`;
  return (
    <div className="hidden items-center justify-between gap-4 lg:flex">
      <div className="flex min-w-0 flex-col gap-0.5">
        <h1 className="truncate text-h1 tracking-[-0.01em]">{title}</h1>
        <p className="text-body text-ink-600">
          {today.data ? recordedToday(today.data.total) : 'ده ملخص فلوسك الشهر ده'}
        </p>
      </div>
      <div className="flex items-center gap-2.5">
        <Link
          to="/transactions"
          className="flex h-10 items-center gap-1.5 rounded-sm border border-line-default bg-bg-surface px-3.5 text-caption-medium"
        >
          {formatMonth(new Date())}
          <ChevronDown className="size-4" aria-hidden />
        </Link>
        {onRecord && (
          <Button icon={<Plus />} onClick={onRecord}>
            سجّل عملية
          </Button>
        )}
      </div>
    </div>
  );
}

/** The phone's home starts on the green hero: avatar on one side, the bell on the other. */
export function HomeTopBar({ name }: { name: string }) {
  const circle = 'grid size-10 place-items-center rounded-full bg-white/20 text-white';
  return (
    <div className="flex items-center justify-between px-5 pt-5 lg:hidden">
      <h1 className="sr-only">
        {greeting(new Date().getHours())} يا {name}
      </h1>
      <Link to="/more" aria-label="المزيد" className={`${circle} text-h3`}>
        {name.trim().charAt(0) || 'ن'}
      </Link>
      <Link to="/notifications" aria-label="التنبيهات" className={circle}>
        <Bell className="size-5" aria-hidden />
      </Link>
    </div>
  );
}
