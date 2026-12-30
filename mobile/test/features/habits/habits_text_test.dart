import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/core/format/format.dart';
import 'package:naseh/features/habits/data/habits_repository.dart';
import 'package:naseh/features/habits/presentation/habit_text.dart';

import 'habits_fixture.dart';

void main() {
  setUpAll(initializeFormatting);

  test('reads the month the server sends', () async {
    final month = await HabitsRepository(HabitsTestApi()).month(null);
    expect(month.today, today);
    expect(month.days, hasLength(31));
    expect(month.habits.first.checkedDays, hasLength(3));
    expect(month.previousPercent, 64);
  });

  test('counts streak days with Arabic number grammar', () {
    expect([1, 2, 3, 10, 11].map(streakText), [
      'السلسلة: يوم',
      'السلسلة: يومين',
      'السلسلة: 3 أيام',
      'السلسلة: 10 أيام',
      'السلسلة: 11 يوم',
    ]);
    expect(streakText(0), 'لسه مفيش سلسلة');
  });

  test('says how the month compares', () {
    expect(comparisonText(72, 64), contains('أحسن من الشهر اللي قبله، كان'));
    expect(comparisonText(50, 64), contains('أقل'));
    expect(bestStreakText(0), 'لسه مفيش سلسلة');
    expect(comparisonText(50, null), 'مفيش شهر قبله نقارن بيه');
  });

  test('weeks start on Saturday and the server counts Sunday as 0', () {
    expect(weekColumn('2027-01-02'), 0);
    expect(weekdayOf('2027-01-03'), 0);
    expect(shiftMonth('2027-01', -1), '2026-12');
  });
}
