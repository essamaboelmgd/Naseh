import type { LucideIcon } from 'lucide-react';
import { TONE_CLASSES, type Tone } from '@/features/finance/tones';
import { cn } from '@/lib/cn';

/** The tinted square icon beside an asset or liability row. */
export function AssetTile({
  icon: Icon,
  tone,
  className,
}: {
  icon: LucideIcon;
  tone: Tone;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-10 shrink-0 place-items-center rounded-sm [&_svg]:size-5',
        TONE_CLASSES[tone],
        className,
      )}
    >
      <Icon />
    </span>
  );
}
