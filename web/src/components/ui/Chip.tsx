import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { chipClass } from './chip-style';

interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  icon?: ReactNode;
}

export function Chip({
  selected = false,
  icon,
  className,
  children,
  type = 'button',
  ...rest
}: ChipProps) {
  return (
    <button type={type} className={chipClass(selected, className)} {...rest}>
      {icon}
      {children}
    </button>
  );
}
