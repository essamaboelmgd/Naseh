import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  deleteAccountsById,
  deleteBudgetsById,
  deleteRecurringById,
  getAccountsByIdCard,
  getBudgets,
  getBudgetsById,
  getRecurring,
  getRecurringById,
  getRecurringCalendar,
  getRecurringSuggestions,
  patchBudgetsById,
  patchRecurringById,
  postBudgets,
  postRecurring,
  postRecurringByIdPaidOutside,
  postRecurringByIdPay,
  postRecurringByIdSkip,
  postRecurringByIdUndo,
  deleteCategoriesById,
  deleteTransactionsById,
  getAccounts,
  getAccountsById,
  getCategories,
  getDashboard,
  getInstitutions,
  getTransactions,
  getTransactionsTransferFee,
  patchAccountsById,
  patchCategoriesById,
  patchTransactionsById,
  postAccounts,
  postAccountsByIdAdjust,
  postCategories,
  postTransactions,
  postTransactionsBulkCategorize,
  postTransactionsBulkDelete,
  postTransactionsByIdRefund,
  unwrap,
  type CreateAccount,
  type CreateBudget,
  type CreateRecurring,
  type PayRecurring,
  type UpdateBudget,
  type UpdateRecurring,
  type CreateCategory,
  type CreateTransaction,
  type GetTransactionsData,
  type UpdateAccount,
  type UpdateCategory,
  type UpdateTransaction,
} from '@/lib/api/client';

/** Every money query lives under this key, so one write refreshes all of them. */
export const FINANCE = 'finance';

export type TransactionFilters = NonNullable<GetTransactionsData['query']>;

export const useDashboard = () =>
  useQuery({ queryKey: [FINANCE, 'dashboard'], queryFn: () => unwrap(getDashboard()) });

export const useAccounts = (includeArchived = false) =>
  useQuery({
    queryKey: [FINANCE, 'accounts', includeArchived],
    queryFn: () =>
      unwrap(getAccounts({ query: { includeArchived: includeArchived ? 'true' : 'false' } })),
  });

export const useAccount = (id: string) =>
  useQuery({
    queryKey: [FINANCE, 'account', id],
    queryFn: () => unwrap(getAccountsById({ path: { id } })),
  });

export const useCategories = () =>
  useQuery({
    queryKey: [FINANCE, 'categories'],
    queryFn: () => unwrap(getCategories()),
    staleTime: 5 * 60_000,
  });

export const useInstitutions = () =>
  useQuery({
    queryKey: ['institutions'],
    queryFn: () => unwrap(getInstitutions()),
    staleTime: Infinity,
  });

export const useTransactions = (filters: TransactionFilters) =>
  useQuery({
    queryKey: [FINANCE, 'transactions', filters],
    queryFn: () => unwrap(getTransactions({ query: filters })),
    placeholderData: keepPreviousData,
  });

export const useTransferFee = (accountId: string | null, amount: number | null) =>
  useQuery({
    queryKey: ['transfer-fee', accountId, amount],
    queryFn: () =>
      unwrap(
        getTransactionsTransferFee({ query: { accountId: accountId ?? '', amount: amount ?? 0 } }),
      ),
    enabled: Boolean(accountId && amount),
    staleTime: Infinity,
  });

export function useFinanceMutation<Input, Output>(mutationFn: (input: Input) => Promise<Output>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [FINANCE] }),
  });
}

export const useCreateTransaction = () =>
  useFinanceMutation((body: CreateTransaction) => unwrap(postTransactions({ body })));

export const useUpdateTransaction = () =>
  useFinanceMutation(({ id, body }: { id: string; body: UpdateTransaction }) =>
    unwrap(patchTransactionsById({ path: { id }, body })),
  );

export const useDeleteTransaction = () =>
  useFinanceMutation((id: string) => unwrap(deleteTransactionsById({ path: { id } })));

export const useRefund = () =>
  useFinanceMutation(({ id, amount }: { id: string; amount?: number }) =>
    unwrap(postTransactionsByIdRefund({ path: { id }, body: amount ? { amount } : {} })),
  );

export const useBulkDelete = () =>
  useFinanceMutation((ids: string[]) => unwrap(postTransactionsBulkDelete({ body: { ids } })));

export const useBulkCategorize = () =>
  useFinanceMutation(({ ids, categoryId }: { ids: string[]; categoryId: string }) =>
    unwrap(postTransactionsBulkCategorize({ body: { ids, categoryId } })),
  );

export const useCreateAccount = () =>
  useFinanceMutation((body: CreateAccount) => unwrap(postAccounts({ body })));

export const useUpdateAccount = () =>
  useFinanceMutation(({ id, body }: { id: string; body: UpdateAccount }) =>
    unwrap(patchAccountsById({ path: { id }, body })),
  );

export const useDeleteAccount = () =>
  useFinanceMutation((id: string) => unwrap(deleteAccountsById({ path: { id } })));

export const useAdjustBalance = () =>
  useFinanceMutation(({ id, balance }: { id: string; balance: number }) =>
    unwrap(postAccountsByIdAdjust({ path: { id }, body: { balance } })),
  );

export const useCreateCategory = () =>
  useFinanceMutation((body: CreateCategory) => unwrap(postCategories({ body })));

export const useUpdateCategory = () =>
  useFinanceMutation(({ id, body }: { id: string; body: UpdateCategory }) =>
    unwrap(patchCategoriesById({ path: { id }, body })),
  );

export const useDeleteCategory = () =>
  useFinanceMutation((id: string) => unwrap(deleteCategoriesById({ path: { id } })));

export const useCardSummary = (accountId: string, enabled: boolean) =>
  useQuery({
    queryKey: [FINANCE, 'card', accountId],
    queryFn: () => unwrap(getAccountsByIdCard({ path: { id: accountId } })),
    enabled,
  });

export const useBudgets = () =>
  useQuery({ queryKey: [FINANCE, 'budgets'], queryFn: () => unwrap(getBudgets()) });

export const useBudget = (id: string) =>
  useQuery({
    queryKey: [FINANCE, 'budget', id],
    queryFn: () => unwrap(getBudgetsById({ path: { id } })),
  });

export const useCreateBudget = () =>
  useFinanceMutation((body: CreateBudget) => unwrap(postBudgets({ body })));

export const useUpdateBudget = () =>
  useFinanceMutation(({ id, body }: { id: string; body: UpdateBudget }) =>
    unwrap(patchBudgetsById({ path: { id }, body })),
  );

export const useDeleteBudget = () =>
  useFinanceMutation((id: string) => unwrap(deleteBudgetsById({ path: { id } })));

export const useRecurringList = () =>
  useQuery({ queryKey: [FINANCE, 'recurring'], queryFn: () => unwrap(getRecurring()) });

export const useRecurring = (id: string) =>
  useQuery({
    queryKey: [FINANCE, 'recurring-item', id],
    queryFn: () => unwrap(getRecurringById({ path: { id } })),
  });

export const useRecurringCalendar = (from: string, to: string) =>
  useQuery({
    queryKey: [FINANCE, 'recurring-calendar', from, to],
    queryFn: () => unwrap(getRecurringCalendar({ query: { from, to } })),
    placeholderData: keepPreviousData,
  });

export const useRecurringSuggestions = () =>
  useQuery({
    queryKey: [FINANCE, 'recurring-suggestions'],
    queryFn: () => unwrap(getRecurringSuggestions()),
  });

export const useCreateRecurring = () =>
  useFinanceMutation((body: CreateRecurring) => unwrap(postRecurring({ body })));

export const useUpdateRecurring = () =>
  useFinanceMutation(({ id, body }: { id: string; body: UpdateRecurring }) =>
    unwrap(patchRecurringById({ path: { id }, body })),
  );

export const useDeleteRecurring = () =>
  useFinanceMutation((id: string) => unwrap(deleteRecurringById({ path: { id } })));

export const usePayRecurring = () =>
  useFinanceMutation(({ id, body }: { id: string; body: PayRecurring }) =>
    unwrap(postRecurringByIdPay({ path: { id }, body })),
  );

export const usePaidOutside = () =>
  useFinanceMutation((id: string) => unwrap(postRecurringByIdPaidOutside({ path: { id } })));

export const useSkipRecurring = () =>
  useFinanceMutation((id: string) => unwrap(postRecurringByIdSkip({ path: { id } })));

export const useUndoRecurring = () =>
  useFinanceMutation((id: string) => unwrap(postRecurringByIdUndo({ path: { id } })));
