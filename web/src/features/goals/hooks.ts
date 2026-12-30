import { useQuery } from '@tanstack/react-query';
import { FINANCE, useFinanceMutation } from '@/features/finance/hooks';
import {
  deleteGoalsById,
  deleteGoalsByIdContributionsByContributionId,
  getGoals,
  getGoalsById,
  patchGoalsById,
  postGoals,
  postGoalsByIdContributions,
  patchGoalsByIdContributionsByContributionId,
  unwrap,
  type AddGoalContribution,
  type UpdateGoalContribution,
  type CreateGoal,
  type UpdateGoal,
} from '@/lib/api/client';

export const useGoals = () =>
  useQuery({ queryKey: [FINANCE, 'goals'], queryFn: () => unwrap(getGoals()) });

export const useGoal = (id: string) =>
  useQuery({
    queryKey: [FINANCE, 'goal', id],
    queryFn: () => unwrap(getGoalsById({ path: { id } })),
  });

export const useCreateGoal = () =>
  useFinanceMutation((body: CreateGoal) => unwrap(postGoals({ body })));

export const useUpdateGoal = () =>
  useFinanceMutation(({ id, body }: { id: string; body: UpdateGoal }) =>
    unwrap(patchGoalsById({ path: { id }, body })),
  );

export const useDeleteGoal = () =>
  useFinanceMutation((id: string) => unwrap(deleteGoalsById({ path: { id } })));

export const useAddContribution = () =>
  useFinanceMutation(({ id, body }: { id: string; body: AddGoalContribution }) =>
    unwrap(postGoalsByIdContributions({ path: { id }, body })),
  );

export const useDeleteContribution = () =>
  useFinanceMutation(({ id, contributionId }: { id: string; contributionId: string }) =>
    unwrap(deleteGoalsByIdContributionsByContributionId({ path: { id, contributionId } })),
  );

export const useUpdateContribution = () =>
  useFinanceMutation(
    ({
      id,
      contributionId,
      body,
    }: {
      id: string;
      contributionId: string;
      body: UpdateGoalContribution;
    }) =>
      unwrap(patchGoalsByIdContributionsByContributionId({ path: { id, contributionId }, body })),
  );
