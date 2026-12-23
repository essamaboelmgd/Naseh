import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useDebounced } from '@/hooks/useDebounced';
import type { Transaction } from '@/lib/api/client';
import type { Filters } from './FilterBar';
import { ALL_TIME, currentMonthKey, monthRange } from './month-filter';

export const PAGE_SIZE = 10;

export function useFilters() {
  const [params] = useSearchParams();
  const accountId = params.get('accountId') ?? '';
  const [filters, setFilters] = useState<Filters>({
    type: 'ALL',
    accountId,
    categoryId: '',
    search: '',
  });
  const [month, setMonth] = useState(accountId ? ALL_TIME : currentMonthKey());
  const [page, setPage] = useState(1);
  const q = useDebounced(filters.search.trim());

  const query = {
    page,
    pageSize: PAGE_SIZE,
    ...monthRange(month),
    ...(filters.type === 'ALL' ? {} : { type: filters.type }),
    ...(filters.accountId ? { accountId: filters.accountId } : {}),
    ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
    ...(q ? { q } : {}),
  };

  return {
    filters,
    month,
    page,
    query,
    narrowed: Boolean(filters.type !== 'ALL' || filters.accountId || filters.categoryId || q),
    setPage,
    change: (change: Partial<Filters>) => {
      setFilters((current) => ({ ...current, ...change }));
      setPage(1);
    },
    changeMonth: (value: string) => {
      setMonth(value);
      setPage(1);
    },
  };
}

export function usePicking() {
  const [picked, setPicked] = useState<ReadonlySet<string> | null>(null);
  return {
    picked,
    toggle: () => {
      setPicked((current) => (current ? null : new Set()));
    },
    stop: () => {
      setPicked(null);
    },
    pick: (transaction: Transaction) => {
      setPicked((current) => {
        const next = new Set(current);
        if (!next.delete(transaction.id)) next.add(transaction.id);
        return next;
      });
    },
  };
}
