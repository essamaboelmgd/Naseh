import { TriangleAlert } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Money } from '@/features/finance/Money';
import type { DebtSummary as Summary } from '@/lib/api/client';
import { formatCount } from '@/lib/format';

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-caption text-ink-600">{label}</span>
      {children}
    </div>
  );
}

export function DebtSummary({ summary }: { summary: Summary }) {
  return (
    <div className="flex flex-col gap-4">
      {summary.highDebt && (
        <p
          role="status"
          className="flex items-center gap-3 rounded-md bg-warning-50 px-4 py-3 text-body-strong text-[#B45309]"
        >
          <TriangleAlert className="size-5 shrink-0" aria-hidden />
          ديونك عدّت نص فلوسك
        </p>
      )}
      <Card className="grid grid-cols-2 gap-5 p-5 lg:grid-cols-4" aria-label="ملخص الديون">
        <Stat label="ليك">
          <Money
            value={summary.lent}
            currency={summary.currency}
            size="m"
            className="text-brand-600"
          />
        </Stat>
        <Stat label="عليك">
          <Money
            value={summary.borrowed}
            currency={summary.currency}
            size="m"
            className="text-danger-500"
          />
        </Stat>
        <Stat label="الصافي">
          <Money value={summary.net} currency={summary.currency} size="m" signed />
        </Stat>
        <Stat label="متأخر">
          <span
            className={`text-number-m tabular ${summary.overdueCount > 0 ? 'text-danger-500' : ''}`}
          >
            {formatCount(summary.overdueCount)}
          </span>
        </Stat>
      </Card>
    </div>
  );
}
