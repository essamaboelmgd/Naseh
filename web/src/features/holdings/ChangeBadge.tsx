import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { formatSignedBp } from '@/lib/format';

/** A price change in basis points as the green or red pill the investment designs use. */
export function ChangeBadge({
  bp,
  icon = false,
  className,
}: {
  bp: number | null;
  icon?: boolean;
  className?: string;
}) {
  if (bp === null) return null;
  const Icon = bp < 0 ? ArrowDownLeft : ArrowUpRight;
  return (
    <Badge tone={bp < 0 ? 'danger' : 'brand'} {...(className ? { className } : {})}>
      <span dir="ltr">{formatSignedBp(bp)}</span>
      {icon && <Icon aria-hidden />}
    </Badge>
  );
}
