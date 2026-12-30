import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { organizerApi, type OrganizerItem } from './organizer-api';
import { choose } from '@/test/choose';
import { OrganizerPage } from './OrganizerPage';
import { toLocalInput } from '@/lib/format';

const appointment: OrganizerItem = {
  id: 'a',
  title: 'تجديد رخصة العربية',
  kind: 'APPOINTMENT',
  dueAt: new Date(Date.now() + 86_400_000).toISOString(),
  priority: 'NORMAL',
  completed: false,
  amount: 125000,
  currency: 'EGP',
  reserved: false,
  remindAt: null,
};
const task: OrganizerItem = {
  id: 'b',
  title: 'ادفع فاتورة النت',
  kind: 'TASK',
  dueAt: new Date().toISOString(),
  priority: 'IMPORTANT',
  completed: false,
  amount: null,
  currency: null,
  reserved: false,
  remindAt: null,
};
let items: OrganizerItem[];

function show() {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
        })
      }
    >
      <OrganizerPage />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  items = [{ ...appointment }, { ...task }];
  vi.spyOn(organizerApi, 'list').mockImplementation(() => Promise.resolve({ items: [...items] }));
  vi.spyOn(organizerApi, 'create').mockImplementation((body) => {
    const created = { ...body, id: 'new', completed: false, reserved: false, remindAt: null };
    items.push(created);
    return Promise.resolve(created);
  });
  vi.spyOn(organizerApi, 'update').mockImplementation((id, body) => {
    const index = items.findIndex((entry) => entry.id === id);
    const updated = { ...items[index]!, ...body };
    items[index] = updated;
    return Promise.resolve(updated);
  });
  vi.spyOn(organizerApi, 'remove').mockImplementation((id) => {
    items = items.filter((entry) => entry.id !== id);
    return Promise.resolve();
  });
  vi.spyOn(organizerApi, 'reserve').mockImplementation((id, reserved) => {
    const index = items.findIndex((entry) => entry.id === id);
    const updated = { ...items[index]!, reserved };
    items[index] = updated;
    return Promise.resolve(updated);
  });
  vi.spyOn(organizerApi, 'reminder').mockImplementation((id, remindAt) => {
    const index = items.findIndex((entry) => entry.id === id);
    const updated = { ...items[index]!, remindAt };
    items[index] = updated;
    return Promise.resolve(updated);
  });
});
afterEach(() => vi.restoreAllMocks());

describe('OrganizerPage', () => {
  it('shows the next appointment and groups tasks, then completes and reopens a task', async () => {
    const user = userEvent.setup();
    show();
    expect(await screen.findByRole('region', { name: 'الميعاد الجاي' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Google Calendar/ })).toHaveAttribute(
      'href',
      expect.stringContaining('calendar.google.com'),
    );
    const check = screen.getByRole('checkbox', { name: 'إكمال ادفع فاتورة النت' });
    await user.click(check);
    await waitFor(() => expect(check).toHaveAttribute('aria-checked', 'true'));
    expect(organizerApi.update).toHaveBeenCalledWith('b', { completed: true });
    await user.click(check);
    await waitFor(() => expect(check).toHaveAttribute('aria-checked', 'false'));
  });

  it('validates and creates an appointment with an optional amount', async () => {
    const user = userEvent.setup();
    show();
    await user.click(await screen.findByRole('button', { name: 'مهمة جديدة' }));
    const dialog = screen.getByRole('dialog');
    choose(within(dialog).getByLabelText('النوع'), 'ميعاد');
    await user.click(within(dialog).getByRole('button', { name: 'ضيف' }));
    expect(within(dialog).getByText('اختار تاريخ ووقت الميعاد.')).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText('الاسم'), 'زيارة الطبيب');
    fireEvent.change(within(dialog).getByLabelText('تاريخ ووقت الميعاد'), {
      target: { value: '2027-01-15T10:30' },
    });
    await user.type(within(dialog).getByLabelText('المبلغ المتوقع (اختياري)'), '250.50');
    await user.click(within(dialog).getByLabelText('مهم'));
    await user.click(within(dialog).getByRole('button', { name: 'ضيف' }));
    await waitFor(() =>
      expect(organizerApi.create).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'زيارة الطبيب',
          kind: 'APPOINTMENT',
          priority: 'IMPORTANT',
          amount: 25050,
          currency: 'EGP',
        }),
      ),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('edits and confirms deletion of an item', async () => {
    const user = userEvent.setup();
    show();
    await user.click(await screen.findByRole('button', { name: 'تعديل ادفع فاتورة النت' }));
    let dialog = screen.getByRole('dialog');
    await user.clear(within(dialog).getByLabelText('الاسم'));
    await user.type(within(dialog).getByLabelText('الاسم'), 'ادفع فاتورة الكهرباء');
    await user.click(within(dialog).getByRole('button', { name: 'احفظ' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(organizerApi.update).toHaveBeenCalledWith(
      'b',
      expect.objectContaining({ title: 'ادفع فاتورة الكهرباء' }),
    );
    await user.click(await screen.findByRole('button', { name: 'تعديل ادفع فاتورة الكهرباء' }));
    dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'احذف' }));
    expect(organizerApi.remove).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'أكد الحذف' }));
    await waitFor(() => expect(organizerApi.remove).toHaveBeenCalledWith('b'));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('reserves and releases an appointment, validates reminders, and clears them', async () => {
    const user = userEvent.setup();
    show();
    await user.click(await screen.findByRole('button', { name: 'احجز المبلغ' }));
    await user.click(await screen.findByRole('button', { name: 'فك الحجز' }));
    await waitFor(() => expect(organizerApi.reserve).toHaveBeenLastCalledWith('a', false));
    await user.click(await screen.findByRole('button', { name: 'احجز المبلغ' }));
    await user.click(await screen.findByRole('button', { name: 'فك الحجز' }));
    await user.click(await screen.findByRole('button', { name: 'فكّرني' }));
    let dialog = screen.getByRole('dialog');
    const input = within(dialog).getByLabelText('وقت التذكير');
    fireEvent.change(input, {
      target: { value: toLocalInput(new Date(Date.now() - 3_600_000).toISOString()) },
    });
    await user.click(within(dialog).getByRole('button', { name: 'احفظ التذكير' }));
    expect(within(dialog).getByText(/اختار وقت في المستقبل/)).toBeInTheDocument();
    fireEvent.change(input, {
      target: { value: toLocalInput(new Date(Date.now() + 2 * 86_400_000).toISOString()) },
    });
    await user.click(within(dialog).getByRole('button', { name: 'احفظ التذكير' }));
    expect(organizerApi.reminder).not.toHaveBeenCalled();
    const value = toLocalInput(new Date(Date.now() + 3_600_000).toISOString());
    fireEvent.change(input, { target: { value } });
    await user.click(within(dialog).getByRole('button', { name: 'احفظ التذكير' }));
    await waitFor(() =>
      expect(organizerApi.reminder).toHaveBeenCalledWith('a', new Date(value).toISOString()),
    );
    await user.click(await screen.findByRole('button', { name: 'عدّل التذكير' }));
    dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'امسح التذكير' }));
    await waitFor(() => expect(organizerApi.reminder).toHaveBeenLastCalledWith('a', null));
  });

  it('keeps failed edits open', async () => {
    const user = userEvent.setup();
    show();
    await screen.findByRole('button', { name: 'تعديل ادفع فاتورة النت' });
    vi.mocked(organizerApi.update).mockRejectedValueOnce(new Error('offline'));
    await user.click(screen.getByRole('button', { name: 'تعديل ادفع فاتورة النت' }));
    await user.clear(within(screen.getByRole('dialog')).getByLabelText('الاسم'));
    await user.type(within(screen.getByRole('dialog')).getByLabelText('الاسم'), 'مهمة معدلة');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'احفظ' }));
    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toBeInTheDocument();
  });

  it('sends only changed fields so editing a title preserves the reservation and reminder', async () => {
    items = [
      { ...appointment, reserved: true, remindAt: new Date(Date.now() + 3_600_000).toISOString() },
    ];
    const user = userEvent.setup();
    show();
    await user.click(await screen.findByRole('button', { name: 'تعديل تجديد رخصة العربية' }));
    const dialog = screen.getByRole('dialog');
    await user.clear(within(dialog).getByLabelText('الاسم'));
    await user.type(within(dialog).getByLabelText('الاسم'), 'تجديد الرخصة');
    await user.click(within(dialog).getByRole('button', { name: 'احفظ' }));
    await waitFor(() =>
      expect(organizerApi.update).toHaveBeenCalledWith('a', { title: 'تجديد الرخصة' }),
    );
  });

  it('renders the empty and failed load states', async () => {
    items = [];
    const first = show();
    expect(await screen.findByText('لسه مفيش مهام أو مواعيد')).toBeInTheDocument();
    first.unmount();
    vi.mocked(organizerApi.list).mockRejectedValueOnce(new Error('offline'));
    show();
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});
