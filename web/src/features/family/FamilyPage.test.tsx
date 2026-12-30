import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Family } from '@/lib/api/client';
import { familyApi } from './family-api';
import { FamilyPage } from './FamilyPage';

const fixture = (): Family => ({
  id: 'family',
  name: 'عيلة عصام',
  budget: 1400000,
  currency: 'EGP',
  spent: 945000,
  remaining: 455000,
  percent: 68,
  owner: true,
  inviteExpiresAt: null,
  shareSpending: false,
  memberLimit: 5,
  members: [
    {
      id: 'owner',
      name: 'عصام',
      owner: true,
      isMe: true,
      shareSpending: false,
      spent: 0,
      sharePercent: 0,
    },
    {
      id: 'member',
      name: 'سارة',
      owner: false,
      isMe: false,
      shareSpending: true,
      spent: 945000,
      sharePercent: 100,
    },
  ],
  recent: [
    {
      id: 'r1',
      memberId: 'member',
      title: 'سوبر ماركت',
      type: 'EXPENSE',
      amount: 86000,
      occurredAt: '2026-12-19T10:00:00Z',
    },
    {
      id: 'r2',
      memberId: 'owner',
      title: 'مصروف خاص',
      type: 'EXPENSE',
      amount: 50000,
      occurredAt: '2026-12-19T10:00:00Z',
    },
  ],
});

function show() {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
        })
      }
    >
      <FamilyPage />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.spyOn(familyApi, 'get').mockResolvedValue({ family: fixture() });
  vi.spyOn(familyApi, 'act').mockResolvedValue({ family: fixture() });
  vi.spyOn(familyApi, 'invite').mockResolvedValue({
    code: 'a'.repeat(64),
    expiresAt: '2027-01-01T10:00:00Z',
  });
});
afterEach(() => vi.restoreAllMocks());

describe('FamilyPage', () => {
  it('renders server totals and hides nonconsenting members and their transactions', async () => {
    show();
    expect(await screen.findByRole('heading', { name: 'عيلة عصام' })).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'نسبة الميزانية المستخدمة' })).toHaveAttribute(
      'aria-valuenow',
      '68',
    );
    expect(screen.getByText('9,450')).toBeInTheDocument();
    expect(screen.getByText('المصاريف مخفية')).toBeInTheDocument();
    expect(screen.getByText(/سوبر ماركت/)).toBeInTheDocument();
    expect(screen.queryByText(/مصروف خاص/)).not.toBeInTheDocument();
  });

  it('requires explicit consent before sharing and permits revocation', async () => {
    const shared = fixture();
    shared.shareSpending = true;
    shared.members[0]!.shareSpending = true;
    vi.mocked(familyApi.act)
      .mockResolvedValueOnce({ family: shared })
      .mockResolvedValueOnce({ family: fixture() });
    const user = userEvent.setup();
    show();
    await user.click(await screen.findByRole('button', { name: 'الصلاحيات' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('switch', { name: 'مشاركة مصاريفي' }));
    expect(familyApi.act).not.toHaveBeenCalled();
    expect(within(dialog).getByText(/هتشارك مصاريفك/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'أكد' }));
    await waitFor(() =>
      expect(within(dialog).getByRole('switch')).toHaveAttribute('aria-checked', 'true'),
    );
    await user.click(within(dialog).getByRole('switch'));
    await waitFor(() =>
      expect(familyApi.act).toHaveBeenLastCalledWith(
        { type: 'sharing', shareSpending: false },
        expect.anything(),
      ),
    );
    await waitFor(() =>
      expect(within(dialog).getByRole('switch')).toHaveAttribute('aria-checked', 'false'),
    );
  });

  it('generates an invite on request and requires confirmation for member removal', async () => {
    const user = userEvent.setup();
    show();
    await user.click(await screen.findByRole('button', { name: 'اعمل كود دعوة' }));
    expect(await screen.findByLabelText('كود الدعوة')).toHaveValue('a'.repeat(64));
    await user.click(screen.getByRole('button', { name: 'الصلاحيات' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'شيل العضو' }));
    expect(familyApi.act).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'أكد' }));
    await waitFor(() =>
      expect(familyApi.act).toHaveBeenCalledWith(
        { type: 'removeMember', id: 'member' },
        expect.anything(),
      ),
    );
  });

  it('creates a family with a piastre budget and no automatic sharing', async () => {
    vi.mocked(familyApi.get).mockResolvedValue({ family: null });
    const user = userEvent.setup();
    show();
    await user.click(await screen.findByRole('button', { name: 'اعمل عيلة' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'اعمل العيلة' }));
    expect(within(dialog).getByText('اكتب اسم من 2 إلى 60 حرف.')).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText('اسم العيلة'), 'عيلة عصام');
    await user.type(within(dialog).getByLabelText('ميزانية البيت'), '14000');
    await user.click(within(dialog).getByRole('button', { name: 'اعمل العيلة' }));
    await waitFor(() =>
      expect(familyApi.act).toHaveBeenCalledWith(
        {
          type: 'create',
          body: { name: 'عيلة عصام', budget: 1400000, currency: 'EGP' },
        },
        expect.anything(),
      ),
    );
  });

  it('lets the owner edit the budget and confirms family deletion', async () => {
    const user = userEvent.setup();
    show();
    await user.click(await screen.findByRole('button', { name: 'الصلاحيات' }));
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'عدّل اسم وميزانية العيلة' }),
    );
    let dialog = screen.getByRole('dialog');
    await user.clear(within(dialog).getByLabelText('ميزانية البيت'));
    await user.type(within(dialog).getByLabelText('ميزانية البيت'), '16000');
    await user.click(within(dialog).getByRole('button', { name: 'احفظ' }));
    await waitFor(() =>
      expect(familyApi.act).toHaveBeenCalledWith(
        {
          type: 'edit',
          body: { name: 'عيلة عصام', budget: 1600000 },
        },
        expect.anything(),
      ),
    );
    await user.click(await screen.findByRole('button', { name: 'الصلاحيات' }));
    dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'احذف العيلة' }));
    expect(familyApi.act).not.toHaveBeenCalledWith({ type: 'delete' }, expect.anything());
    await user.click(within(dialog).getByRole('button', { name: 'أكد' }));
    await waitFor(() =>
      expect(familyApi.act).toHaveBeenLastCalledWith({ type: 'delete' }, expect.anything()),
    );
  });

  it('joins with a validated code and lets a non-owner leave after confirmation', async () => {
    const memberFamily = { ...fixture(), owner: false };
    vi.mocked(familyApi.get).mockResolvedValue({ family: null });
    vi.mocked(familyApi.act)
      .mockResolvedValueOnce({ family: memberFamily })
      .mockResolvedValueOnce({ family: null });
    const user = userEvent.setup();
    show();
    await user.click(await screen.findByRole('button', { name: 'انضم لعيلة' }));
    let dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText('كود الدعوة'), 'a'.repeat(64));
    await user.click(within(dialog).getByRole('button', { name: 'انضم' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await user.click(screen.getAllByRole('button', { name: 'الصلاحيات' })[0]!);
    dialog = screen.getByRole('dialog');
    expect(
      within(dialog).queryByRole('button', { name: 'عدّل اسم وميزانية العيلة' }),
    ).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'اخرج من العيلة' }));
    await user.click(within(dialog).getByRole('button', { name: 'أكد' }));
    await waitFor(() =>
      expect(familyApi.act).toHaveBeenLastCalledWith({ type: 'leave' }, expect.anything()),
    );
  });

  it('lets only the owner cancel an active invitation after confirmation', async () => {
    vi.mocked(familyApi.get).mockResolvedValue({
      family: { ...fixture(), inviteExpiresAt: '2027-01-01T12:00:00Z' },
    });
    vi.spyOn(familyApi, 'cancelInvite').mockResolvedValue(undefined);
    show();
    const user = userEvent.setup();
    expect(await screen.findByText(/الدعوة الحالية صالحة لحد/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'إلغاء الدعوة' }));
    expect(familyApi.cancelInvite).not.toHaveBeenCalled();
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'رجوع' }));
    expect(familyApi.cancelInvite).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'إلغاء الدعوة' }));
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'إلغاء الدعوة' }),
    );
    await waitFor(() => expect(familyApi.cancelInvite).toHaveBeenCalledOnce());
  });
});
