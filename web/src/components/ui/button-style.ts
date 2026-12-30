import { cn } from '@/lib/cn';

export type ButtonVariant = 'primary' | 'brand' | 'secondary' | 'soft' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-ink-900 text-white hover:bg-ink-900/90',
  brand: 'bg-brand-500 text-white hover:bg-brand-600',
  secondary: 'border border-line-default bg-bg-surface text-ink-900 hover:bg-bg-soft',
  soft: 'bg-brand-50 text-brand-600 hover:bg-brand-50/70',
  ghost: 'text-ink-900 hover:bg-ink-900/5',
  danger: 'bg-danger-50 text-danger-600 hover:bg-danger-500 hover:text-white',
};

const sizes: Record<ButtonSize, string> = {
  sm: 'h-[34px] gap-2 rounded-xs px-3 text-caption-medium [&_svg]:size-4',
  md: 'h-11 gap-2 rounded-sm px-[18px] text-body-strong [&_svg]:size-[18px]',
  icon: 'size-11 rounded-sm [&_svg]:size-[18px]',
  lg: 'h-[52px] gap-2 rounded-field px-6 text-body-strong [&_svg]:size-5',
};

/** Shared with links that look like buttons. */
export function buttonClass({
  variant = 'primary',
  size = 'md',
  block = false,
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  className?: string | undefined;
}) {
  return cn(
    'inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-colors duration-150',
    'disabled:cursor-not-allowed disabled:opacity-50',
    variants[variant],
    sizes[size],
    block && 'w-full',
    className,
  );
}
