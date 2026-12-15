import { cn } from '@/lib/cn';

/** The Figma input box: soft at rest, white with a brand border while focused. */
export function controlClass(invalid: boolean, className?: string) {
  return cn(
    'h-[52px] w-full rounded-field border-[1.5px] px-4 transition-colors',
    invalid
      ? 'border-danger-500 bg-danger-50'
      : 'border-transparent bg-bg-soft focus-within:border-brand-500 focus-within:bg-bg-surface has-[:disabled]:text-ink-400',
    className,
  );
}
