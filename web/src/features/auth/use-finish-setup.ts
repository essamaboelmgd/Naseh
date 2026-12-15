import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { FINANCE } from '@/features/finance/hooks';
import { postAccounts, postMeOnboarding, unwrap } from '@/lib/api/client';
import { draftOf, selectedChoices, toNewAccount, type Drafts } from './onboarding-accounts';
import { useSetMe } from './session-hooks';

export interface SetupAnswers {
  name: string;
  currency: string;
  salaryDay: string;
  drafts: Drafts;
}

/** Creates the picked accounts, then marks the person as set up. A retry skips what already saved. */
export function useFinishSetup() {
  const setMe = useSetMe();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [created, setCreated] = useState<ReadonlySet<string>>(new Set());

  return useMutation({
    mutationFn: async ({ name, currency, salaryDay, drafts }: SetupAnswers) => {
      for (const choice of selectedChoices(drafts)) {
        if (created.has(choice.key)) continue;
        const body = toNewAccount(choice, draftOf(drafts, choice.key), currency);
        await unwrap(postAccounts({ body }));
        setCreated((current) => new Set(current).add(choice.key));
      }
      return unwrap(
        postMeOnboarding({
          body: {
            name: name.trim(),
            currency: currency as 'EGP',
            salaryDay: salaryDay ? Number(salaryDay) : null,
          },
        }),
      );
    },
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: [FINANCE] });
      setMe(data);
      await navigate('/', { replace: true });
    },
  });
}
