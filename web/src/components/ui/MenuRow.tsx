import { ChevronLeft, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router';

/** A tappable row of a link list: tinted icon tile, label, chevron. */
export function MenuRow({
  to,
  label,
  icon: Icon,
}: {
  to: string;
  label: string;
  icon: LucideIcon;
}) {
  return (
    <Link to={to} className="flex h-16 items-center gap-3 px-5 hover:bg-bg-soft">
      <span className="grid size-10 place-items-center rounded-full bg-brand-50 text-brand-600">
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="flex-1 text-body-strong">{label}</span>
      <ChevronLeft className="size-4 text-ink-400 ltr:rotate-180" aria-hidden />
    </Link>
  );
}
