import { useState } from 'react';
import { useAccounts, useCreateTransaction, useUpdateTransaction } from '@/features/finance/hooks';
import { parsePounds } from '@/lib/format';
import type { RecordRequest } from './record-context';
import {
  initialState,
  toCreateBody,
  toUpdateBody,
  validate,
  type FormErrors,
  type FormState,
} from './transaction-form';

export type SetField = <K extends keyof FormState>(key: K, value: FormState[K]) => void;

/** The dialog's fields, what they are checked against and how they are saved. */
export function useTransactionForm(request: RecordRequest, onDone: () => void) {
  const accounts = useAccounts();
  const { editing } = request;
  const list = accounts.data?.accounts ?? [];
  const firstAccount =
    request.accountId ?? list.find((account) => account.id !== request.toAccountId)?.id ?? '';

  const [state, setState] = useState<FormState>(() =>
    initialState(request.type ?? 'EXPENSE', firstAccount, editing, new Date(), {
      toAccountId: request.toAccountId,
      amount: request.amount,
      title: request.title,
    }),
  );
  const [errors, setErrors] = useState<FormErrors>({});
  const create = useCreateTransaction();
  const update = useUpdateTransaction();

  const accountId = state.accountId || firstAccount;
  const from = list.find((account) => account.id === accountId);
  const to = list.find((account) => account.id === state.toAccountId);
  const needsToAmount = Boolean(from && to && from.currency !== to.currency);

  const set: SetField = (key, value) => {
    setState((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const submit = () => {
    const current = { ...state, accountId };
    const wordsOnly = editing?.type === 'REFUND' || editing?.type === 'ADJUSTMENT';
    const found = wordsOnly ? {} : validate(current, needsToAmount);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    const done = { onSuccess: onDone };
    if (editing) {
      update.mutate({ id: editing.id, body: toUpdateBody(current, needsToAmount, editing) }, done);
    } else {
      create.mutate(toCreateBody(current, needsToAmount), done);
    }
  };

  return {
    state,
    set,
    errors,
    submit,
    editing,
    accounts: list,
    noAccounts: list.length === 0 && accounts.isSuccess,
    accountId,
    from,
    to,
    needsToAmount,
    amount: parsePounds(state.amount),
    wordsOnly: editing?.type === 'REFUND' || editing?.type === 'ADJUSTMENT',
    saving: editing ? update : create,
  };
}

export type TransactionForm = ReturnType<typeof useTransactionForm>;
