import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { habitsApi, type Habit, type HabitMonth, type HabitProgress } from './habits-api';
import { HabitsPage } from './HabitsPage';

const TODAY = '2027-01-15';
const progress = (habit: Habit, checkedDays: string[] = []): HabitProgress => ({
  ...habit,
  streak: 3,
  bestStreak: 5,
  due: 15,
  done: checkedDays.length,
  percent: 40,
  checkedDays,
});
const reading: Habit = {
  id: 'a',
  title: 'قراءة القرآن',
  icon: 'BOOK',
  weekdays: [0, 1, 2, 3, 4, 5, 6],
  startsOn: '2027-01-01',
};
const walking: Habit = { ...reading, id: 'b', title: 'المشي', icon: 'WALK' };
let habits: HabitProgress[];

function month(): HabitMonth {
  const done = habits.filter((habit) => habit.checkedDays.includes(TODAY)).length;
  const today = { due: habits.length, done, percent: habits.length ? done * 50 : null };
  return {
    month: '2027-01',
    today: TODAY,
    summary: { due: 30, done: 12, percent: 40, perfectDays: 2, previousPercent: 30 },
    todaySummary: today,
    days: Array.from({ length: 31 }, (_, index) => ({
      date: `2027-01-${String(index + 1).padStart(2, '0')}`,
      due: 0,
      done: 0,
      percent: null,
    })),
    habits: habits.map((habit) => ({ ...habit })),
  };
}

function show() {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
        })
      }
    >
      <HabitsPage />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  habits = [progress(reading), progress(walking)];
  vi.spyOn(habitsApi, 'month').mockImplementation(() => Promise.resolve(month()));
  vi.spyOn(habitsApi, 'create').mockImplementation((body) => {
    const habit = { ...body, id: 'new' };
    habits.push(progress(habit));
    return Promise.resolve(habit);
  });
  vi.spyOn(habitsApi, 'update').mockImplementation((id, body) => {
    habits = habits.map((habit) => (habit.id === id ? { ...habit, ...body } : habit));
    return Promise.resolve({ ...reading, ...body, id });
  });
  vi.spyOn(habitsApi, 'remove').mockImplementation((id) => {
    habits = habits.filter((habit) => habit.id !== id);
    return Promise.resolve();
  });
  vi.spyOn(habitsApi, 'setDay').mockImplementation((id, date, done) => {
    habits = habits.map((habit) =>
      habit.id === id ? { ...habit, checkedDays: done ? [date] : [] } : habit,
    );
    return Promise.resolve({ date, done });
  });
  vi.spyOn(habitsApi, 'order').mockImplementation((ids) => {
    habits = ids.map((id) => habits.find((habit) => habit.id === id)!);
    return Promise.resolve();
  });
});
afterEach(() => vi.restoreAllMocks());

const onDesktop = () =>
  vi.spyOn(window, 'matchMedia').mockReturnValue({
    matches: true,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  } as unknown as MediaQueryList);

const box = (name = reading.title) => screen.getByRole('checkbox', { name });

describe('HabitsPage', () => {
  it('shows today and ticks a habit, then refetches the numbers', async () => {
    const user = userEvent.setup();
    show();
    expect(await screen.findByText('عملت 0 من 2 النهارده')).toBeInTheDocument();
    expect(screen.getAllByText('السلسلة: 3 أيام')).toHaveLength(2);
    await user.click(box());
    expect(box()).toBeChecked();
    expect(habitsApi.setDay).toHaveBeenCalledWith('a', TODAY, true);
    expect(await screen.findByText('عملت 1 من 2 النهارده')).toBeInTheDocument();
  });

  it('ticks at once and rolls back with an error when saving fails', async () => {
    const user = userEvent.setup();
    let fail: (error: Error) => void = () => undefined;
    vi.mocked(habitsApi.setDay).mockReturnValueOnce(
      new Promise((_resolve, reject) => {
        fail = reject;
      }),
    );
    show();
    await screen.findByRole('checkbox', { name: reading.title });
    await user.click(box());
    expect(box()).toBeChecked();
    fail(new Error('offline'));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    await waitFor(() => expect(box()).not.toBeChecked());
  });

  it('shows what the server holds when a tick and its undo both fail', async () => {
    const user = userEvent.setup();
    const fails: ((error: Error) => void)[] = [];
    vi.mocked(habitsApi.setDay).mockImplementation(
      () => new Promise((_resolve, reject) => fails.push(reject)),
    );
    show();
    await screen.findByRole('checkbox', { name: reading.title });
    vi.mocked(habitsApi.month).mockRejectedValue(new Error('offline'));
    await user.click(box());
    await user.click(box());
    await waitFor(() => expect(fails).toHaveLength(1));
    fails[0]!(new Error('offline'));
    await waitFor(() => expect(fails).toHaveLength(2));
    fails[1]!(new Error('offline'));
    await waitFor(() => expect(habitsApi.month).toHaveBeenCalledTimes(2));
    expect(box()).not.toBeChecked();
  });

  it('keeps the newest order while an older one is still being saved', async () => {
    const user = userEvent.setup();
    habits.push(progress({ ...reading, id: 'c', title: 'المذاكرة' }));
    const saves: (() => void)[] = [];
    vi.mocked(habitsApi.order).mockImplementation(
      () => new Promise((resolve) => saves.push(() => resolve(undefined))),
    );
    show();
    await user.click(await screen.findByRole('button', { name: 'ترتيب' }));
    await user.click(screen.getByRole('button', { name: 'لفوق: المذاكرة' }));
    await user.click(screen.getByRole('button', { name: 'لفوق: المذاكرة' }));
    await waitFor(() => expect(saves).toHaveLength(1));
    saves[0]!();
    await waitFor(() => expect(saves).toHaveLength(2));
    expect(habitsApi.order).toHaveBeenLastCalledWith(['c', 'a', 'b']);
    expect(habitsApi.month).toHaveBeenCalledTimes(1);
    saves[1]!();
    await waitFor(() => expect(habitsApi.month).toHaveBeenCalledTimes(2));
  });

  it('goes back two months with two quick clicks, and home again when one fails', async () => {
    const user = userEvent.setup();
    show();
    const back = await screen.findByRole('button', { name: 'الشهر اللي فات' });
    let fail: (error: Error) => void = () => undefined;
    vi.mocked(habitsApi.month).mockImplementation(
      () => new Promise((_resolve, reject) => (fail = reject)),
    );
    await user.click(back);
    await user.click(back);
    expect(habitsApi.month).toHaveBeenLastCalledWith('2026-11');
    fail(new Error('offline'));
    await user.click(await screen.findByRole('button', { name: 'ارجع للشهر الحالي' }));
    expect(await screen.findByRole('checkbox', { name: reading.title })).toBeInTheDocument();
  });

  it('adds a habit after validating the name and days', async () => {
    const user = userEvent.setup();
    show();
    await user.click(await screen.findByRole('button', { name: 'عادة جديدة' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('radio', { name: 'أيام معينة' }));
    await user.click(within(dialog).getByRole('button', { name: 'ضيف' }));
    expect(within(dialog).getByText('اكتب اسم من حرفين على الأقل.')).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText('اسم العادة'), 'تمرين');
    await user.click(within(dialog).getByRole('radio', { name: 'تمرين' }));
    await user.click(within(dialog).getByRole('button', { name: 'ضيف' }));
    await waitFor(() =>
      expect(habitsApi.create).toHaveBeenCalledWith({
        title: 'تمرين',
        icon: 'GYM',
        weekdays: [0, 1, 2, 3, 4, 5, 6],
        startsOn: TODAY,
      }),
    );
    expect(await screen.findByRole('checkbox', { name: 'تمرين' })).toBeInTheDocument();
  });

  it('edits only what changed and confirms deletion', async () => {
    const user = userEvent.setup();
    show();
    await user.click(await screen.findByRole('button', { name: 'تعديل قراءة القرآن' }));
    let dialog = screen.getByRole('dialog');
    await user.clear(within(dialog).getByLabelText('اسم العادة'));
    await user.type(within(dialog).getByLabelText('اسم العادة'), 'ورد القرآن');
    await user.click(within(dialog).getByRole('button', { name: 'احفظ' }));
    await waitFor(() =>
      expect(habitsApi.update).toHaveBeenCalledWith('a', { title: 'ورد القرآن' }),
    );
    await user.click(await screen.findByRole('button', { name: 'حذف ورد القرآن' }));
    dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/سجل الأيام/)).toBeInTheDocument();
    expect(habitsApi.remove).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'أكد الحذف' }));
    await waitFor(() =>
      expect(screen.queryByRole('checkbox', { name: 'ورد القرآن' })).not.toBeInTheDocument(),
    );
  });

  it('saves a new order', async () => {
    const user = userEvent.setup();
    show();
    await user.click(await screen.findByRole('button', { name: 'ترتيب' }));
    await user.click(screen.getByRole('button', { name: 'لفوق: المشي' }));
    await waitFor(() => expect(habitsApi.order).toHaveBeenCalledWith(['b', 'a']));
  });

  it('offers six suggestions when empty and creates one with a click', async () => {
    habits = [];
    const user = userEvent.setup();
    show();
    const suggestion = await screen.findByRole('button', { name: 'صلاة الفجر في وقتها' });
    expect(screen.getByRole('button', { name: 'تسجيل مصاريف اليوم' })).toBeInTheDocument();
    await user.click(suggestion);
    await waitFor(() =>
      expect(habitsApi.create).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'صلاة الفجر في وقتها', icon: 'MOSQUE' }),
      ),
    );
    expect(
      await screen.findByRole('checkbox', { name: 'صلاة الفجر في وقتها' }),
    ).toBeInTheDocument();
  });

  it('offers a retry when loading fails', async () => {
    const user = userEvent.setup();
    vi.mocked(habitsApi.month).mockRejectedValueOnce(new Error('offline'));
    show();
    await user.click(await screen.findByRole('button', { name: 'حاول تاني' }));
    expect(await screen.findByRole('checkbox', { name: reading.title })).toBeInTheDocument();
  });

  it('keeps the board reachable by keyboard after the focused habit is gone', async () => {
    onDesktop();
    const user = userEvent.setup();
    show();
    const board = await screen.findByRole('grid', { name: 'لوحة الشهر' });
    const cells = () => within(board).getAllByRole('button');
    cells().at(-1)!.focus();
    await user.click(screen.getByRole('button', { name: 'حذف المشي' }));
    await user.click(screen.getByRole('button', { name: 'أكد الحذف' }));
    await waitFor(() => expect(cells()).toHaveLength(31));
    expect(cells().filter((cell) => cell.tabIndex === 0)).toHaveLength(1);
  });

  it('labels every cell of the desktop board and ticks a past day', async () => {
    onDesktop();
    const user = userEvent.setup();
    show();
    const board = await screen.findByRole('grid', { name: 'لوحة الشهر' });
    const cells = within(board).getAllByRole('button', { name: /ما اتعملتش/ });
    await user.click(cells[0]!);
    expect(habitsApi.setDay).toHaveBeenCalledWith('a', '2027-01-01', true);
    await user.click(within(board).getAllByRole('button', { name: /لسه جاي/ })[0]!);
    expect(habitsApi.setDay).toHaveBeenCalledTimes(1);
  });
});
