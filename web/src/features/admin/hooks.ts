import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getAdminAudit,
  getAdminOverview,
  getAdminUsers,
  getAdminUsersById,
  patchAdminPlansByCode,
  patchAdminUsersById,
  postAdminUsersByIdSubscription,
  unwrap,
  type AdminUserDetail,
  type GetAdminUsersData,
  type GrantSubscription,
  type PatchAdminPlansByCodeData,
} from '@/lib/api/client';

export type UserFilters = NonNullable<GetAdminUsersData['query']>;

export const adminKeys = {
  overview: ['admin', 'overview'] as const,
  users: (filters: UserFilters) => ['admin', 'users', filters] as const,
  user: (id: string) => ['admin', 'user', id] as const,
  audit: (page: number) => ['admin', 'audit', page] as const,
};

export const useOverview = () =>
  useQuery({ queryKey: adminKeys.overview, queryFn: () => unwrap(getAdminOverview()) });

export const useUsers = (filters: UserFilters) =>
  useQuery({
    queryKey: adminKeys.users(filters),
    queryFn: () => unwrap(getAdminUsers({ query: filters })),
    placeholderData: keepPreviousData,
  });

export const useAdminUser = (id: string) =>
  useQuery({
    queryKey: adminKeys.user(id),
    queryFn: () => unwrap(getAdminUsersById({ path: { id } })),
  });

export const useAudit = (page: number) =>
  useQuery({
    queryKey: adminKeys.audit(page),
    queryFn: () => unwrap(getAdminAudit({ query: { page, pageSize: 25 } })),
    placeholderData: keepPreviousData,
  });

function useUserMutation<T>(id: string, run: (input: T) => Promise<AdminUserDetail>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: async (detail) => {
      queryClient.setQueryData(adminKeys.user(id), detail);
      await queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      await queryClient.invalidateQueries({ queryKey: adminKeys.overview });
    },
  });
}

export const useUpdateUser = (id: string) =>
  useUserMutation(id, (body: { status?: 'ACTIVE' | 'SUSPENDED'; role?: 'USER' | 'ADMIN' }) =>
    unwrap(patchAdminUsersById({ path: { id }, body })),
  );

export const useGrantPlan = (id: string) =>
  useUserMutation(id, (body: GrantSubscription) =>
    unwrap(postAdminUsersByIdSubscription({ path: { id }, body })),
  );

export function useUpdatePlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      code,
      body,
    }: {
      code: PatchAdminPlansByCodeData['path']['code'];
      body: NonNullable<PatchAdminPlansByCodeData['body']>;
    }) => unwrap(patchAdminPlansByCode({ path: { code }, body })),
    onSuccess: (data) => {
      queryClient.setQueryData(['plans'], data);
    },
  });
}
