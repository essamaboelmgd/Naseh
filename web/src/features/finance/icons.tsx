import {
  ArrowLeftRight,
  Baby,
  Banknote,
  BookOpen,
  Briefcase,
  CarFront,
  ChartLine,
  Coffee,
  CreditCard,
  Ellipsis,
  Gamepad2,
  Gift,
  Heart,
  House,
  Landmark,
  PawPrint,
  PiggyBank,
  Plane,
  ReceiptText,
  Repeat,
  Scale,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Utensils,
  Wallet,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { Account, Category, Transaction } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { TONE_CLASSES, type Tone } from './tones';

export const CATEGORY_ICONS: Record<Category['icon'], LucideIcon> = {
  food: Utensils,
  cart: ShoppingCart,
  bag: ShoppingBag,
  car: CarFront,
  bolt: Zap,
  home: House,
  heart: Heart,
  book: BookOpen,
  game: Gamepad2,
  phone: Smartphone,
  gift: Gift,
  repeat: Repeat,
  receipt: ReceiptText,
  dots: Ellipsis,
  bank: Landmark,
  briefcase: Briefcase,
  chart: ChartLine,
  coffee: Coffee,
  plane: Plane,
  shirt: Shirt,
  baby: Baby,
  paw: PawPrint,
  tools: Wrench,
  sparkles: Sparkles,
};

export const ACCOUNT_ICONS: Record<Account['kind'], LucideIcon> = {
  BANK: Landmark,
  WALLET: Wallet,
  CASH: Banknote,
  CREDIT_CARD: CreditCard,
  SAVINGS: PiggyBank,
};

const ACCOUNT_TONES: Record<Account['kind'], Tone> = {
  BANK: 'blue',
  WALLET: 'green',
  CASH: 'gray',
  CREDIT_CARD: 'violet',
  SAVINGS: 'amber',
};

const SIZES = {
  sm: 'size-9 rounded-[10px] [&_svg]:size-4',
  md: 'size-11 rounded-sm [&_svg]:size-5',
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
  transaction: Transaction;
  size?: keyof typeof SIZES;
}) {
  if (transaction.type === 'TRANSFER') {
    return <IconBadge icon={ArrowLeftRight} tone="gray" size={size ?? 'md'} />;
  }
  if (transaction.type === 'ADJUSTMENT') {
    return <IconBadge icon={Scale} tone="gray" size={size ?? 'md'} />;
  }
  const category = transaction.category;
  return category ? (
    <IconBadge icon={CATEGORY_ICONS[category.icon]} tone={category.tone} size={size ?? 'md'} />
  ) : (
    <IconBadge icon={Ellipsis} tone="gray" size={size ?? 'md'} />
  );
}
