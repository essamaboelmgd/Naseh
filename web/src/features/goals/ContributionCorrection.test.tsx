import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import {
  patchGoalsByIdContributionsByContributionId,
  type Goal,
  type GoalContribution,
} from '@/lib/api/client';
import { apiFail, apiOk, renderWithApi } from '@/test/api';
import { ContributionDialog } from './ContributionDialog';

vi.mock('@/lib/api/client', async (original) => ({
  ...(await original<typeof import('@/lib/api/client')>()),
  patchGoalsByIdContributionsByContributionId: vi.fn(),
}));
vi.mock('@/features/finance/hooks', async (original) => ({
  ...(await original<typeof import('@/features/finance/hooks')>()),
  useAccounts: () => ({ data: { accounts: [] } }),
}));

const goal = { id: 'g1', name: 'بيت', monthlyContribution: 0 } as Goal;
const contribution = {
  id: 'c1',
  type: 'DEPOSIT',
  amount: 10000,
  account: null,
  note: null,
  occurredAt: '2026-12-20T12:00:00.000Z',
} as GoalContribution;
const close = vi.fn();
const open = () =>
  renderWithApi(
    <ContributionDialog goal={goal} type="DEPOSIT" contribution={contribution} onClose={close} />,
  );

beforeEach(() => vi.resetAllMocks());

it('sends only the changed goal amount', async () => {
  vi.mocked(patchGoalsByIdContributionsByContributionId).mockImplementation(() => apiOk({}));
  open();
  await userEvent.clear(screen.getByLabelText('المبلغ'));
  await userEvent.type(screen.getByLabelText('المبلغ'), '120');
  await userEvent.click(screen.getByRole('button', { name: 'احفظ التعديل' }));
  await waitFor(() => expect(close).toHaveBeenCalled());
  expect(patchGoalsByIdContributionsByContributionId).toHaveBeenCalledWith({
    path: { id: 'g1', contributionId: 'c1' },
    body: { amount: 12000 },
  });
});

it('cancels goal editing without a request', async () => {
  open();
  await userEvent.click(screen.getByRole('button', { name: 'إلغاء' }));
  expect(patchGoalsByIdContributionsByContributionId).not.toHaveBeenCalled();
});

it('explains a server refusal and keeps goal editing open', async () => {
  vi.mocked(patchGoalsByIdContributionsByContributionId).mockImplementation(() =>
    apiFail('WITHDRAWN_ALREADY'),
  );
  open();
  await userEvent.clear(screen.getByLabelText('المبلغ'));
  await userEvent.type(screen.getByLabelText('المبلغ'), '120');
  await userEvent.click(screen.getByRole('button', { name: 'احفظ التعديل' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('صحح السحب الأول');
  expect(close).not.toHaveBeenCalled();
});
