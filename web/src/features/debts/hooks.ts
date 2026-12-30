import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  deleteDebtsById,
  deleteDebtsByIdPaymentsByPaymentId,
  deletePeopleById,
  deleteSplitsById,
  getDebts,
  getDebtsById,
  getDebtsGroups,
  getPeople,
  getPeopleById,
  getPeopleByIdStatement,
  getPublicSplitsByToken,
  getSplits,
  getSplitsById,
  patchDebtsById,
  patchPeopleById,
  patchSplitsById,
  postDebts,
  postDebtsByIdPayments,
  patchDebtsByIdPaymentsByPaymentId,
  postPeople,
  postPeopleByIdMerge,
  postPeopleByIdSettle,
  postPublicSplitsByTokenParticipantsByIdClaim,
  postSplits,
  postSplitsByIdParticipantsByPidSettle,
  postSplitsByIdToken,
  unwrap,
  type CreateDebt,
  type CreatePerson,
  type CreateSplit,
  type GetDebtsData,
  type PayDebt,
  type UpdateDebtPayment,
  type SettlePerson,
  type UpdateDebt,
  type UpdatePerson,
} from '@/lib/api/client';
import { FINANCE, useFinanceMutation } from '@/features/finance/hooks';

export type DebtFilters = NonNullable<GetDebtsData['query']>;

export const useDebts = (filters: DebtFilters) =>
  useQuery({
    queryKey: [FINANCE, 'debts', filters],
    queryFn: () => unwrap(getDebts({ query: filters })),
    placeholderData: keepPreviousData,
  });

export const useDebt = (id: string) =>
  useQuery({
    queryKey: [FINANCE, 'debt', id],
    queryFn: () => unwrap(getDebtsById({ path: { id } })),
  });

export const useDebtGroups = () =>
  useQuery({ queryKey: [FINANCE, 'debt-groups'], queryFn: () => unwrap(getDebtsGroups()) });

export const useCreateDebt = () =>
  useFinanceMutation((body: CreateDebt) => unwrap(postDebts({ body })));

export const useUpdateDebt = () =>
  useFinanceMutation(({ id, body }: { id: string; body: UpdateDebt }) =>
    unwrap(patchDebtsById({ path: { id }, body })),
  );

export const useDeleteDebt = () =>
  useFinanceMutation((id: string) => unwrap(deleteDebtsById({ path: { id } })));

export const usePayDebt = () =>
  useFinanceMutation(({ id, body }: { id: string; body: PayDebt }) =>
    unwrap(postDebtsByIdPayments({ path: { id }, body })),
  );

export const useDeletePayment = () =>
  useFinanceMutation(({ id, paymentId }: { id: string; paymentId: string }) =>
    unwrap(deleteDebtsByIdPaymentsByPaymentId({ path: { id, paymentId } })),
  );

export const useUpdatePayment = () =>
  useFinanceMutation(
    ({ id, paymentId, body }: { id: string; paymentId: string; body: UpdateDebtPayment }) =>
      unwrap(patchDebtsByIdPaymentsByPaymentId({ path: { id, paymentId }, body })),
  );

export const usePeople = (q: string, includeArchived = false) =>
  useQuery({
    queryKey: [FINANCE, 'people', q, includeArchived],
    queryFn: () =>
      unwrap(
        getPeople({
          query: { ...(q ? { q } : {}), includeArchived: includeArchived ? 'true' : 'false' },
        }),
      ),
    placeholderData: keepPreviousData,
  });

export const usePerson = (id: string) =>
  useQuery({
    queryKey: [FINANCE, 'person', id],
    queryFn: () => unwrap(getPeopleById({ path: { id } })),
  });

export const usePersonStatement = (id: string) =>
  useQuery({
    queryKey: [FINANCE, 'person-statement', id],
    queryFn: () => unwrap(getPeopleByIdStatement({ path: { id } })),
  });

export const useCreatePerson = () =>
  useFinanceMutation((body: CreatePerson) => unwrap(postPeople({ body })));

export const useUpdatePerson = () =>
  useFinanceMutation(({ id, body }: { id: string; body: UpdatePerson }) =>
    unwrap(patchPeopleById({ path: { id }, body })),
  );

export const useDeletePerson = () =>
  useFinanceMutation((id: string) => unwrap(deletePeopleById({ path: { id } })));

export const useMergePerson = () =>
  useFinanceMutation(({ id, intoId }: { id: string; intoId: string }) =>
    unwrap(postPeopleByIdMerge({ path: { id }, body: { intoId } })),
  );

export const useSettlePerson = () =>
  useFinanceMutation(({ id, body }: { id: string; body: SettlePerson }) =>
    unwrap(postPeopleByIdSettle({ path: { id }, body })),
  );

export const useSplits = (page: number) =>
  useQuery({
    queryKey: [FINANCE, 'splits', page],
    queryFn: () => unwrap(getSplits({ query: { page, pageSize: 20 } })),
    placeholderData: keepPreviousData,
  });

export const useSplit = (id: string) =>
  useQuery({
    queryKey: [FINANCE, 'split', id],
    queryFn: () => unwrap(getSplitsById({ path: { id } })),
  });

export const useCreateSplit = () =>
  useFinanceMutation((body: CreateSplit) => unwrap(postSplits({ body })));

export const useRenameSplit = () =>
  useFinanceMutation(({ id, title }: { id: string; title: string }) =>
    unwrap(patchSplitsById({ path: { id }, body: { title } })),
  );

export const useDeleteSplit = () =>
  useFinanceMutation((id: string) => unwrap(deleteSplitsById({ path: { id } })));

export const useRegenerateToken = () =>
  useFinanceMutation((id: string) => unwrap(postSplitsByIdToken({ path: { id } })));

export const useSettleParticipant = () =>
  useFinanceMutation(
    ({ id, pid, accountId }: { id: string; pid: string; accountId: string | null }) =>
      unwrap(postSplitsByIdParticipantsByPidSettle({ path: { id, pid }, body: { accountId } })),
  );

export const usePublicSplit = (token: string) =>
  useQuery({
    queryKey: ['public-split', token],
    queryFn: () => unwrap(getPublicSplitsByToken({ path: { token } })),
    retry: false,
  });

export function useClaimShare(token: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(postPublicSplitsByTokenParticipantsByIdClaim({ path: { token, id } })),
    onSuccess: (data) => {
      queryClient.setQueryData(['public-split', token], data);
    },
  });
}
