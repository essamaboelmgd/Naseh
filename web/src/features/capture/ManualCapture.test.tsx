import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ManualCapture } from './ManualCapture';

describe('manual capture', () => {
  it('requires review and consent before staging an SMS', async () => {
    const user = userEvent.setup();
    const stage = vi.fn().mockResolvedValue(undefined);
    render(
      <ManualCapture source="SMS" accounts={[]} busy={false} onClose={vi.fn()} onStage={stage} />,
    );
    await user.type(screen.getByLabelText('المبلغ'), '65.50');
    await user.click(screen.getByRole('button', { name: 'راجع البيانات' }));
    expect(screen.getByRole('alert')).toBeVisible();
    await user.type(screen.getByLabelText('اسم البنك أو المرسل'), 'CIB');
    await user.type(screen.getByLabelText('الوصف (اختياري)'), 'قهوة');
    await user.click(screen.getByRole('button', { name: 'راجع البيانات' }));
    expect(stage).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'وافق وضيف للمراجعة' }));
    expect(stage).toHaveBeenCalledWith(
      expect.objectContaining({
        source: 'SMS',
        type: 'EXPENSE',
        amount: 6550,
        currency: 'EGP',
        sender: 'CIB',
        title: 'قهوة',
      }),
    );
  });
});
