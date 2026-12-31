import { categoryName } from '@/features/finance/labels';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Tag, Wallet } from 'lucide-react';
import type { ReactNode } from 'react';
import { Chip } from '@/components/ui/Chip';
import { chipClass } from '@/components/ui/chip-style';
import { SearchField } from '@/components/ui/SearchField';
import { useAccounts, useCategories, type TransactionFilters } from '@/features/finance/hooks';
import { cn } from '@/lib/cn';
import { FilterSelect } from './FilterSelect';

export type TypeFilter = 'ALL' | NonNullable<TransactionFilters['type']>;

export interface Filters {
  type: TypeFilter;
  accountId: string;
  categoryId: string;
  search: string;
}

const TYPE_CHIPS: { value: TypeFilter; label: string; icon?: ReactNode }[] = [
  { value: 'ALL', label: 'الكل' },
  { value: 'EXPENSE', label: 'مصروف', icon: <ArrowUpRight aria-hidden /> },
  { value: 'INCOME', label: 'دخل', icon: <ArrowDownLeft aria-hidden /> },
  { value: 'TRANSFER', label: 'تحويل', icon: <ArrowLeftRight aria-hidden /> },
];

interface FilterBarProps {
  filters: Filters;
  onChange: (change: Partial<Filters>) => void;
  /** Phones keep the account and category chips behind the filter button. */
  showMore: boolean;
  autoFocus?: boolean;
  menu: ReactNode;
}

export function FilterBar({ filters, onChange, showMore, autoFocus, menu }: FilterBarProps) {
  const { t: translateCopy } = useTranslation();
  const accounts = useAccounts(true);
  const categories = useCategories();
  const more = cn(!showMore && 'max-lg:hidden');

  return (
    <div
      data-tour="transactions"
      className="mb-5 flex flex-col gap-3 xl:flex-row xl:items-center xl:gap-2.5"
    >
      <SearchField
        label={translateCopy('دوّر')}
        className="flex-1"
        autoFocus={autoFocus}
        placeholder={translateCopy('دوّر بالتاجر، الفئة، المبلغ أو الملاحظة')}
        value={filters.search}
        onChange={(search) => {
          onChange({ search });
        }}
      />
      <div
        className="flex min-w-0 flex-wrap items-center gap-2.5"
        role="group"
        aria-label={translateCopy('نوع العملية')}
      >
        {TYPE_CHIPS.map((chip) => (
          <Chip
            key={chip.value}
            icon={chip.icon}
            selected={filters.type === chip.value}
            aria-pressed={filters.type === chip.value}
            onClick={() => {
              onChange({ type: chip.value });
            }}
          >
            {translateCopy(chip.label)}
          </Chip>
        ))}
        <FilterSelect
          label={translateCopy('الحساب')}
          icon={<Wallet className="size-4" aria-hidden />}
          className={chipClass(filters.accountId !== '', more)}
          value={filters.accountId}
          options={[
            { value: '', label: translateCopy('كل الحسابات') },
            ...(accounts.data?.accounts ?? []).map((account) => ({
              value: account.id,
              label: account.name,
            })),
          ]}
          onChange={(accountId) => {
            onChange({ accountId });
          }}
        />
        <FilterSelect
          label={translateCopy('الفئة')}
          icon={<Tag className="size-4" aria-hidden />}
          className={chipClass(filters.categoryId !== '', more)}
          value={filters.categoryId}
          options={[
            { value: '', label: translateCopy('كل الفئات') },
            ...(categories.data?.categories ?? [])
              .filter((category) => !category.parentId)
              .map((category) => ({ value: category.id, label: categoryName(category) })),
          ]}
          onChange={(categoryId) => {
            onChange({ categoryId });
          }}
        />
        <span className={more}>{menu}</span>
      </div>
    </div>
  );
}
