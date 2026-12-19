import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Account } from '@/lib/api/client';
import { ExtractedReview } from './ExtractedReview';

const accounts = [{ id: 'a', name: 'CIB', currency: 'EGP', archived: false }] as Account[];

describe('extracted statement review', () => {
  it('requires explicit column, account and sign choices before staging', async () => {
    const user = userEvent.setup();
    const onImport = vi.fn().mockResolvedValue(undefined);
    render(
      <ExtractedReview
        content={{
          name: 'statement.xlsx',
          rows: [
            ['Date', 'Amount', 'Title'],
            ['2026-01-01', '-65', 'قهوة'],
          ],
        }}
        accounts={accounts}
        busy={false}
        onClose={vi.fn()}
        onImport={onImport}
      />,
    );
    await user.click(screen.getByLabelText('الصف الأول عناوين'));
    await user.selectOptions(screen.getByLabelText('عمود التاريخ'), '0');
    await user.selectOptions(screen.getByLabelText('عمود المبلغ'), '1');
    await user.selectOptions(screen.getByLabelText('عمود الوصف (اختياري)'), '2');
    await user.selectOptions(screen.getByLabelText('حساب الكشف'), 'a');
    await user.selectOptions(screen.getByLabelText('معنى المبلغ الموجب'), 'income');
    await user.click(screen.getByRole('button', { name: 'راجع قبل الاستيراد' }));
    expect(onImport).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'وافق واستورد للمراجعة' }));
    expect(onImport).toHaveBeenCalledWith(
      {
        csv: '"Date","Amount","Title"\n"2026-01-01","-65","قهوة"',
        accountId: 'a',
        currency: 'EGP',
        columns: { date: 0, amount: 1, title: 2 },
        positiveIsIncome: true,
      },
      'statement.xlsx',
    );
  });

  it('lets the owner split PDF text explicitly and review the resulting cells', async () => {
    const user = userEvent.setup();
    render(
      <ExtractedReview
        content={{ name: 'statement.pdf', text: '2026-01-01|-65|قهوة' }}
        accounts={accounts}
        busy={false}
        onClose={vi.fn()}
        onImport={vi.fn()}
      />,
    );
    await user.selectOptions(screen.getByLabelText('الفاصل'), '|');
    await user.click(screen.getByRole('button', { name: 'قسّم السطور' }));
    expect(screen.getByLabelText('صف 1 عمود 2')).toHaveValue('-65');
    expect(screen.getByLabelText('عمود المبلغ')).toHaveValue('');
  });
});
