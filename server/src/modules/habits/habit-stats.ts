export interface HabitForStats {
  startsOn: string;
  weekdays: number[];
  checkedDays: ReadonlySet<string>;
}

export const percent = (done: number, due: number) =>
  due === 0 ? null : Math.floor((done * 100) / due);

export function weekday(day: string) {
  return new Date(`${day}T00:00:00.000Z`).getUTCDay();
}

export function counts(habit: HabitForStats, day: string, today: string) {
  return (
    day >= habit.startsOn &&
    day <= today &&
    (habit.weekdays.includes(weekday(day)) || habit.checkedDays.has(day))
  );
}

export function rangeDays(month: string) {
  const [year, number] = month.split('-').map(Number);
  const length = new Date(Date.UTC(year ?? 0, number ?? 1, 0)).getUTCDate();
  return Array.from({ length }, (_, index) => `${month}-${String(index + 1).padStart(2, '0')}`);
}

export function totals(habits: HabitForStats[], days: string[], today: string) {
  let due = 0;
  let done = 0;
  for (const day of days)
    for (const habit of habits) {
      if (!counts(habit, day, today)) continue;
      due++;
      if (habit.checkedDays.has(day)) done++;
    }
  return { due, done, percent: percent(done, due) };
}

const pad = (value: number) => String(value).padStart(2, '0');

/** Day keys from the newest to the oldest, a month at a time, because a `Date` per day is slow. */
function* daysBack(newest: string, oldest: string) {
  let [year = 0, month = 1, day = 1] = newest.split('-').map(Number);
  for (;;) {
    const prefix = `${year}-${pad(month)}-`;
    for (; day > 0; day--) {
      const key = prefix + pad(day);
      if (key < oldest) return;
      yield key;
    }
    month = month === 1 ? 12 : month - 1;
    if (month === 12) year--;
    day = new Date(Date.UTC(year, month, 0)).getUTCDate();
  }
}

export function streaks(habit: HabitForStats, today: string) {
  let streak = 0;
  let bestStreak = 0;
  let run = 0;
  let currentOpen = true;
  let dayOfWeek = weekday(today);
  for (const day of daysBack(today, habit.startsOn)) {
    const scheduled = habit.weekdays.includes(dayOfWeek);
    dayOfWeek = (dayOfWeek + 6) % 7;
    const checked = habit.checkedDays.has(day);
    if (!scheduled && !checked) continue;
    if (checked) {
      run++;
      if (run > bestStreak) bestStreak = run;
      if (currentOpen) streak++;
    } else if (day !== today || run > 0) {
      run = 0;
      currentOpen = false;
    }
  }
  return { streak, bestStreak };
}
