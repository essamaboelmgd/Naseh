import { useQuery } from '@tanstack/react-query';
import { FINANCE, useFinanceMutation } from '@/features/finance/hooks';
import { getPlan, patchPlan, unwrap, type UpdatePlan } from '@/lib/api/client';

export const usePlan = () =>
  useQuery({ queryKey: [FINANCE, 'plan'], queryFn: () => unwrap(getPlan()) });

export const useUpdatePlan = () =>
  useFinanceMutation((body: UpdatePlan) => unwrap(patchPlan({ body })));
