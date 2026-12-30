import { describe, expect, it } from 'vitest';
import { comparisonText, streakText } from './habit-text';
import { cellState, shiftMonth, weeksOf } from './habit-days';

describe('habit wording', () => {
  it('counts streak days with Arabic number grammar', () => {
    expect([1, 2, 3, 11].map(streakText)).toEqual([
      'السلسلة: يوم',
      'السلسلة: يومين',
      'السلسلة: 3 أيام',
      'السلسلة: 11 يوم',
    ]);
    expect(streakText(0)).toBe('لسه مفيش سلسلة');
  });

  it('says how the month compares with the one before', () => {
    const summary = { due: 10, done: 7, percent: 70, perfectDays: 0, previousPercent: 60 };
    expect(comparisonText(summary)).toBe('أحسن من الشهر اللي قبله، كان 60%');
    expect(comparisonText({ ...summary, previousPercent: 80 })).toContain('أقل');
    expect(comparisonText({ ...summary, previousPercent: null })).toBe('مفيش شهر قبله نقارن بيه');
  });
});

describe('habit days', () => {
  it('starts a new week every Saturday', () => {
    const days = ['2027-01-01', '2027-01-02', '2027-01-03'].map((date) => ({
      date,
      due: 0,
      done: 0,
      percent: null,
    }));
    expect(weeksOf(days).map((week) => week.length)).toEqual([1, 2]);
    expect(shiftMonth('2027-01', -1)).toBe('2026-12');
  });

  it('tells the states of a day apart', () => {
    const habit = {
      id: 'a',
      title: 'قراءة',
      icon: 'BOOK' as const,
      weekdays: [5],
      startsOn: '2027-01-02',
      streak: 0,
      bestStreak: 0,
      due: 0,
      done: 0,
      percent: null,
      checkedDays: ['2027-01-01', '2027-01-03'],
    };
    const state = (date: string) => cellState(habit, date, '2027-01-15');
    expect(
      ['2027-01-01', '2027-01-03', '2027-01-04', '2027-01-08', '2027-01-15', '2027-01-16'].map(
        state,
      ),
    ).toEqual(['before', 'done', 'off', 'missed', 'open', 'future']);
  });
});
