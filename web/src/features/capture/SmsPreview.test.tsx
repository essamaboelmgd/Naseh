import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { SmsPreviewInput } from '@/lib/api/client';
import { ManualCapture } from './ManualCapture';

describe('pasted SMS preview', () => {
  it('sends only with consent and stages edited fields with the original external ID', async () => {
    const user = userEvent.setup();
    const preview = vi.fn().mockResolvedValue({
      candidate: {
        source: 'SMS',
        type: 'EXPENSE',
        amount: 6500,
        currency: 'EGP',
        occurredAt: '2026-01-01T10:20:30.000Z',
        title: 'قهوة',
        sender: 'CIB',
        externalId: 'sms:123',
      },
      reason: null,
    });
    const stage = vi.fn().mockResolvedValue(undefined);
    render(
      <ManualCapture
        source="SMS"
        accounts={[]}
        busy={false}
        onClose={vi.fn()}
        onStage={stage}
        onPreviewSms={preview}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'الصق رسالة للمعاينة' }));
    await user.type(screen.getByLabelText('اسم البنك أو المرسل'), 'CIB');
    await user.type(screen.getByLabelText('نص الرسالة'), 'Paid 65 EGP');
    const send = screen.getByRole('button', { name: 'اعرض المعاينة' });
    expect(send).toBeDisabled();
    expect(preview).not.toHaveBeenCalled();
    const consent = screen.getByRole('checkbox');
    await user.click(consent);
    await user.type(screen.getByLabelText('نص الرسالة'), '.');
    expect(consent).not.toBeChecked();
    await user.click(consent);
    await user.click(send);
    await screen.findByLabelText('المبلغ');
    expect(preview).toHaveBeenCalledOnce();
    const request = preview.mock.calls[0]?.[0] as SmsPreviewInput | undefined;
    expect(request?.sender).toBe('CIB');
    expect(request?.text).toBe('Paid 65 EGP.');
    expect(new Date(request?.receivedAt ?? '').toISOString()).toBe(request?.receivedAt);
    expect(stage).not.toHaveBeenCalled();
    await user.clear(screen.getByLabelText('المبلغ'));
    await user.type(screen.getByLabelText('المبلغ'), '70');
    await user.click(screen.getByRole('button', { name: 'راجع البيانات' }));
    await user.click(screen.getByRole('button', { name: 'وافق وضيف للمراجعة' }));
    expect(stage).toHaveBeenCalledWith(
      expect.objectContaining({
        source: 'SMS',
        amount: 7000,
        externalId: 'sms:123',
        occurredAt: '2026-01-01T10:20:30.000Z',
      }),
    );
    expect(stage.mock.calls[0]?.[0]).not.toHaveProperty('text');
  });

  it('offers manual entry when the preview is ambiguous', async () => {
    const user = userEvent.setup();
    const preview = vi.fn().mockResolvedValue({ candidate: null, reason: 'AMBIGUOUS' });
    const stage = vi.fn();
    render(
      <ManualCapture
        source="SMS"
        accounts={[]}
        busy={false}
        onClose={vi.fn()}
        onStage={stage}
        onPreviewSms={preview}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'الصق رسالة للمعاينة' }));
    await user.type(screen.getByLabelText('اسم البنك أو المرسل'), 'CIB');
    await user.type(screen.getByLabelText('نص الرسالة'), 'two amounts');
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'اعرض المعاينة' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('أكتر من عملية');
    expect(stage).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'اكتب البيانات يدويًا' }));
    await waitFor(() => {
      expect(screen.getByLabelText('اسم البنك أو المرسل')).toHaveValue('CIB');
    });
    expect(screen.queryByLabelText('نص الرسالة')).not.toBeInTheDocument();
  });
});
