import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { useMe } from '@/features/auth/session-hooks';
import {
  useAccounts,
  useCategories,
  useCreateTransaction,
  useUpdateTransaction,
} from '@/features/finance/hooks';
import { saveDraft as storeDraft } from '@/features/offline/draft-store';
import { useOnline } from '@/features/offline/use-online';
import { parsePounds } from '@/lib/format';
import { useTranslation } from '@/lib/i18n/useTranslation';
import type { RecordRequest } from './record-context';
import {
  hasFixedMoney,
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
  const { t } = useTranslation();
  const categories = useCategories();
  const me = useMe();
  const navigate = useNavigate();
  const online = useOnline();
  const { editing } = request;
  const accounts = useAccounts(Boolean(editing));
  const recorded = [editing?.account.id, editing?.toAccount?.id];
  const list = (accounts.data?.accounts ?? []).filter(
    (account) => !account.archived || recorded.includes(account.id),
  );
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
  const [submittedOnline, setSubmittedOnline] = useState(false);
  const create = useCreateTransaction();
  const update = useUpdateTransaction();
  const draft = useMutation({
    networkMode: 'always',
    mutationFn: async () => {
      if (!me.data?.user.id) throw new Error(t('سجّل الدخول الأول.'));
      if (!from || (state.type === 'TRANSFER' && !to))
        throw new Error('Account details are unavailable.');
      const current = { ...state, accountId };
      if (!Number.isFinite(new Date(current.occurredAt).getTime()))
        throw new Error('اختار تاريخ صحيح.');
      const body = toCreateBody(current, needsToAmount);
      const category = categories.data?.categories.find((item) => item.id === current.categoryId);
      await storeDraft(
        me.data.user.id,
        { ...body, occurredAt: new Date(current.occurredAt).toISOString() },
        {
          account: from.name,
          currency: from.currency,
          ...(category ? { category: category.name } : {}),
          ...(to ? { destination: to.name } : {}),
        },
      );
    },
    onSuccess: () => {
      onDone();
      void navigate('/drafts');
    },
  });

  const accountId = state.accountId || firstAccount;
  const from = list.find((account) => account.id === accountId);
  const to = list.find((account) => account.id === state.toAccountId);
  const needsToAmount = Boolean(from && to && from.currency !== to.currency);
  const english = me.data?.user.locale === 'en';
  const accountError = t('بيانات الحساب مش متاحة.');
  const localizeErrors = (errors: FormErrors): FormErrors =>
    Object.fromEntries(Object.entries(errors).map(([key, value]) => [key, t(value)]));

  const set: SetField = (key, value) => {
    setState((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const submit = () => {
    if (!online || draft.isPending) return;
    const current = { ...state, accountId };
    const wordsOnly = editing?.type === 'REFUND' || editing?.type === 'ADJUSTMENT';
    const checked = validate(current, needsToAmount);
    const own: FormErrors =
      editing?.type === 'REFUND' && checked.amount ? { amount: checked.amount } : {};
    const found = localizeErrors(wordsOnly ? own : checked);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    const done = { onSuccess: onDone };
    if (editing) {
      update.mutate({ id: editing.id, body: toUpdateBody(current, needsToAmount, editing) }, done);
    } else {
      setSubmittedOnline(true);
      create.mutate(toCreateBody(current, needsToAmount), done);
    }
  };

  const saveDraft = () => {
    if (editing || submittedOnline || draft.isPending) return;
    const found = localizeErrors(validate({ ...state, accountId }, needsToAmount));
    if (!from) found.accountId = accountError;
    if (state.type === 'TRANSFER' && !to) found.toAccountId = accountError;
    setErrors(found);
    if (!Object.values(found).some(Boolean)) draft.mutate();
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
    moneyFixed: hasFixedMoney(editing) || editing?.type === 'ADJUSTMENT',
    inSplit: hasFixedMoney(editing),
    saving: editing ? update : create,
    draft,
    saveDraft,
    online,
    english,
    canSaveDraft: !editing && !submittedOnline && Boolean(me.data?.user.id),
  };
}

export type TransactionForm = ReturnType<typeof useTransactionForm>;
