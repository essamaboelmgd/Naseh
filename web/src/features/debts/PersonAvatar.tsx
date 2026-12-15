import { cn } from '@/lib/cn';

/** The avatar colours of the design, picked by slot; see avatar-slots.ts. */
const COLORS = [
  'bg-[#2f5bea]',
  'bg-pink-600',
  'bg-warning-500',
  'bg-violet-600',
  'bg-ink-900',
] as const;

export function PersonAvatar({
  person,
  slot,
  size = 40,
}: {
  person: { name: string };
  slot: number;
  size?: 32 | 40 | 56;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid shrink-0 place-items-center rounded-full font-bold text-white',
        COLORS[slot % COLORS.length],
        size === 56
          ? 'size-14 text-[22px] leading-[1.4]'
          : size === 32
            ? 'size-8 text-caption-medium'
            : 'size-10 text-h3',
      )}
    >
      {person.name.trim().charAt(0)}
    </span>
  );
}
