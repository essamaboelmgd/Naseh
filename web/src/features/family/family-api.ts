import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  deleteFamily,
  deleteFamilyInvite,
  deleteFamilyMembersById,
  deleteFamilyMembership,
  getFamily,
  patchFamily,
  patchFamilySharing,
  postFamily,
  postFamilyInvite,
  postFamilyJoin,
  unwrap,
  type Family,
} from '@/lib/api/client';

export type FamilyData = { family: Family | null };
export type FamilyAction =
  | { type: 'create'; body: { name: string; budget: number; currency: string } }
  | { type: 'edit'; body: { name?: string; budget?: number } }
  | { type: 'join'; code: string }
  | { type: 'sharing'; shareSpending: boolean }
  | { type: 'removeMember'; id: string }
  | { type: 'leave' | 'delete' };

export const familyApi = {
  get: () => unwrap(getFamily()),
  invite: () => unwrap(postFamilyInvite()),
  cancelInvite: () => unwrap(deleteFamilyInvite()),
  act: async (action: FamilyAction): Promise<FamilyData | null> => {
    switch (action.type) {
      case 'create':
        return unwrap(postFamily({ body: action.body }));
      case 'edit':
        return unwrap(patchFamily({ body: action.body }));
      case 'join':
        return unwrap(postFamilyJoin({ body: { code: action.code } }));
      case 'sharing':
        return unwrap(patchFamilySharing({ body: { shareSpending: action.shareSpending } }));
      case 'removeMember':
        await unwrap(deleteFamilyMembersById({ path: { id: action.id } }));
        return null;
      case 'leave':
        await unwrap(deleteFamilyMembership());
        return { family: null };
      case 'delete':
        await unwrap(deleteFamily());
        return { family: null };
    }
  },
};

const key = ['family'] as const;
export const useFamily = () => useQuery({ queryKey: key, queryFn: familyApi.get });

export function useFamilyAction() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: familyApi.act,
    onMutate: () => client.cancelQueries({ queryKey: key }),
    onSuccess: async (data) => {
      if (data) client.setQueryData(key, data);
      else await client.invalidateQueries({ queryKey: key });
    },
  });
}
