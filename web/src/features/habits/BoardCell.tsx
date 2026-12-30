import { Check, Minus, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { CellState } from './habit-days';

const styles: Record<CellState, string> = {
  done: 'border-brand-600 bg-brand-600 text-bg-surface',
  missed: 'border-transparent bg-bg-soft text-ink-600',
  open: 'border-brand-600 border-[3px]',
  off: 'border-transparent text-ink-400',
  future: 'border-dashed border-line-default',
  before: 'border-transparent',
};

/** Each state has its own shape, so it reads without colour. */
export function CellMark({ state }: { state: CellState }) {
  return (
    <span
      aria-hidden
      className={cn('grid size-6 place-items-center rounded-full border', styles[state])}
    >
      {state === 'done' && <Check className="size-4" strokeWidth={3} />}
      {state === 'missed' && <X className="size-3" strokeWidth={3} />}
      {state === 'off' && <Minus className="size-3" />}
    </span>
  );
}
