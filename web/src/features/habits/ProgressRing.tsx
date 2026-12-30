import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

const RADIUS = 16;
const LENGTH = 2 * Math.PI * RADIUS;

/** A round meter; the colour comes from the surrounding text colour. */
export function ProgressRing({
  percent,
  className,
  children,
}: {
  percent: number | null;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <span className={cn('relative inline-grid shrink-0 place-items-center', className)}>
      <svg viewBox="0 0 40 40" className="absolute inset-0 size-full -rotate-90" aria-hidden>
        <circle
          cx="20"
          cy="20"
          r={RADIUS}
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.22"
          strokeWidth="4"
        />
        {percent !== null && percent > 0 && (
          <circle
            cx="20"
            cy="20"
            r={RADIUS}
            fill="none"
            stroke="currentColor"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={LENGTH}
            strokeDashoffset={LENGTH * (1 - percent / 100)}
            className="transition-[stroke-dashoffset] duration-500"
          />
        )}
      </svg>
      <span className="relative">{children}</span>
    </span>
  );
}
