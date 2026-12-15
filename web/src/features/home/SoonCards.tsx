import { Sparkles } from 'lucide-react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';

/* The design's cards whose numbers arrive in a later phase: same place and shape, no figures. */

export function SafeToSpendSoon() {
  return (
    <Card className="flex flex-col gap-2.5 p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-caption-medium text-ink-600">تقدر تصرف النهارده</p>
        <Badge tone="brand">قريبًا</Badge>
      </div>
      <p className="flex h-8 items-center text-caption-medium text-ink-600">
        هيتحسب من خطة الشهر أول ما توصل.
      </p>
      <div className="h-2 rounded-pill bg-bg-soft" />
    </Card>
  );
}

export function AdvisorSoon() {
  return (
    <Link to="/naseh" className="flex flex-col gap-2.5 rounded-md bg-brand-50 p-4">
      <span className="flex items-center gap-2">
        <span className="grid size-[30px] place-items-center rounded-xs bg-brand-500 text-white">
          <Sparkles className="size-4" aria-hidden />
        </span>
        <span className="text-h3">ناصح بيقولك</span>
      </span>
      <span className="text-body">قريبًا هقولك هنا فين تقدر توفّر من صرفك.</span>
    </Link>
  );
}

export function GoalsSoon() {
  return (
    <Link to="/plan" className="flex flex-col gap-4 rounded-md bg-ink-900 p-5 text-white">
      <span className="flex items-center justify-between gap-3">
        <span className="text-h3">أهدافك</span>
        <span className="text-caption-medium text-accent-500">قريبًا</span>
      </span>
      <span className="text-body text-ink-400">
        صندوق الطوارئ ومقدم العربية ومصيف الساحل: هتتابع كل هدف وصل لفين.
      </span>
      <span className="h-2 rounded-pill bg-ink-800" />
    </Link>
  );
}
