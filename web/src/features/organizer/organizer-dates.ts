import { formatDayMonth, formatTime } from '@/lib/format';
import { say } from '@/lib/i18n/ui-text';
import type { OrganizerItem } from './organizer-api';

export type OrganizerGroup = 'today' | 'week' | 'later';

function dayStart(date: Date) {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

function addDays(date: Date, count: number) {
  const result = new Date(date);
  result.setDate(result.getDate() + count);
  return result;
}

export function groupItems(items: OrganizerItem[], now: Date) {
  const today = dayStart(now);
  const tomorrow = addDays(today, 1);
  const end = addDays(today, 7 - ((today.getDay() + 1) % 7));
  const groups: Record<OrganizerGroup, OrganizerItem[]> = { today: [], week: [], later: [] };
  for (const item of items) {
    const time = item.dueAt ? new Date(item.dueAt).getTime() : Infinity;
    const group = time < tomorrow.getTime() ? 'today' : time < end.getTime() ? 'week' : 'later';
    groups[group].push(item);
  }
  for (const group of Object.values(groups)) {
    group.sort(
      (a, b) =>
        Number(a.completed) - Number(b.completed) ||
        (a.dueAt ? new Date(a.dueAt).getTime() : Infinity) -
          (b.dueAt ? new Date(b.dueAt).getTime() : Infinity) ||
        a.title.localeCompare(b.title, 'ar'),
    );
  }
  return groups;
}

export function nextAppointment(items: OrganizerItem[], now: Date) {
  return items
    .filter(
      (item) =>
        item.kind === 'APPOINTMENT' &&
        !item.completed &&
        item.dueAt &&
        new Date(item.dueAt).getTime() >= now.getTime(),
    )
    .sort(
      (a, b) =>
        (a.dueAt ? Date.parse(a.dueAt) : Infinity) - (b.dueAt ? Date.parse(b.dueAt) : Infinity),
    )[0];
}

export function dueLabel(iso: string, now: Date, withTime = false) {
  const date = new Date(iso);
  const start = dayStart(now);
  const day = dayStart(date).getTime();
  const label =
    day === start.getTime()
      ? say('النهارده', 'Today')
      : day === addDays(start, 1).getTime()
        ? say('بكرة', 'Tomorrow')
        : day < start.getTime()
          ? say(`متأخر · ${formatDayMonth(iso)}`, `Overdue · ${formatDayMonth(iso)}`)
          : formatDayMonth(iso);
  return withTime ? `${label} · ${formatTime(iso)}` : label;
}

export function googleCalendarUrl(item: OrganizerItem) {
  if (!item.dueAt) return undefined;
  const start = new Date(item.dueAt);
  const end = new Date(start.getTime() + 60 * 60_000);
  const stamp = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: item.title,
    dates: `${stamp(start)}/${stamp(end)}`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
