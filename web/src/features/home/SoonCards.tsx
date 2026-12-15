import { Sparkles } from 'lucide-react';
import { Link } from 'react-router';

/* The design's advisor card, whose text arrives in a later phase: same place and shape, no figures. */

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
