import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  deleteAccountsById,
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
  type CreateCategory,
  type CreateTransaction,
  type GetTransactionsData,
  type UpdateAccount,
  type UpdateCategory,
  type UpdateTransaction,
} from '@/lib/api/client';

/** Every money query lives under this key, so one write refreshes all of them. */
const FINANCE = 'finance';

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

function useFinanceMutation<Input, Output>(mutationFn: (input: Input) => Promise<Output>) {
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
