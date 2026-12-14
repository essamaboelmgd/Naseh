import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Spinner } from './Spinner';

type Variant = 'primary' | 'brand' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

const variants: Record<Variant, string> = {
  primary: 'bg-ink-900 text-white hover:bg-ink-900/90',
  brand: 'bg-brand-500 text-white hover:bg-brand-600',
  secondary: 'bg-bg-surface text-ink-900 border border-line-default hover:bg-bg-soft',
  ghost: 'text-ink-900 hover:bg-ink-900/5',
  danger: 'bg-danger-50 text-danger-500 hover:bg-danger-500 hover:text-white',
};

const sizes: Record<Size, string> = {
  sm: 'h-9 px-4 text-caption-medium gap-1.5',
  md: 'h-11 px-5 text-body-strong gap-2',
  lg: 'h-14 px-6 text-h3 gap-2',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
  block?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  block = false,
  disabled,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled ?? loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-pill font-semibold whitespace-nowrap transition-colors duration-150',
        'disabled:cursor-not-allowed disabled:opacity-50',
        variants[variant],
        sizes[size],
        block && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading ? <Spinner className="size-4" /> : icon}
      {children}
    </button>
  );
}
