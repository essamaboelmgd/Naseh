import { ArrowLeftRight, Ellipsis, HandCoins, Scale, type LucideIcon } from 'lucide-react';
import type { Account, Category, Transaction } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { ACCOUNT_ICONS, ACCOUNT_TONES, CATEGORY_ICONS } from './icon-maps';
import { TONE_CLASSES, type Tone } from './tones';

const SIZES = {
  sm: 'size-9 rounded-xs [&_svg]:size-4',
  md: 'size-10 rounded-sm [&_svg]:size-5',
  lg: 'size-14 rounded-field [&_svg]:size-6',
};

interface BadgeIconProps {
  icon: LucideIcon;
  tone: Tone;
  size?: keyof typeof SIZES;
  className?: string;
}

export function IconBadge({ icon: Icon, tone, size = 'md', className }: BadgeIconProps) {
  return (
    <span
      className={cn('grid shrink-0 place-items-center', SIZES[size], TONE_CLASSES[tone], className)}
      aria-hidden
    >
      <Icon />
    </span>
  );
}

export function AccountIcon({ kind, size }: { kind: Account['kind']; size?: keyof typeof SIZES }) {
  return <IconBadge icon={ACCOUNT_ICONS[kind]} tone={ACCOUNT_TONES[kind]} size={size ?? 'md'} />;
}

export function TransactionIcon({
  transaction,
  size,
}: {
  transaction: Pick<Transaction, 'type'> & {
    category?: Pick<Category, 'icon' | 'tone'> | null;
  };
  size?: keyof typeof SIZES;
}) {
  if (transaction.type === 'TRANSFER') {
    return <IconBadge icon={ArrowLeftRight} tone="gray" size={size ?? 'md'} />;
  }
  if (transaction.type === 'ADJUSTMENT') {
    return <IconBadge icon={Scale} tone="gray" size={size ?? 'md'} />;
  }
  if (transaction.type === 'DEBT_OUT' || transaction.type === 'DEBT_IN') {
    return (
      <IconBadge
        icon={HandCoins}
        tone={transaction.type === 'DEBT_OUT' ? 'amber' : 'teal'}
        size={size ?? 'md'}
      />
    );
  }
  const category = transaction.category;
  return category ? (
    <IconBadge icon={CATEGORY_ICONS[category.icon]} tone={category.tone} size={size ?? 'md'} />
  ) : (
    <IconBadge icon={Ellipsis} tone="gray" size={size ?? 'md'} />
  );
}
