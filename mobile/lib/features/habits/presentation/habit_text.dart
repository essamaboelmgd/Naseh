import '../../../core/format/format.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/app_language.dart';
import '../data/habits_repository.dart';

const everyDay = [0, 1, 2, 3, 4, 5, 6];

/// Saturday first, in the server's numbering where 0 is Sunday.
const weekOrder = [6, 0, 1, 2, 3, 4, 5];

LucideIconData habitIcon(String icon) => switch (icon) {
  'MOSQUE' => Lucide.mosque,
  'BOOK' => Lucide.book,
  'WATER' => Lucide.water,
  'GYM' => Lucide.dumbbell,
  'WALK' => Lucide.footprints,
  'SLEEP' => Lucide.moonStar,
  'STUDY' => Lucide.graduation,
  'MONEY' => Lucide.wallet,
  'HEART' => Lucide.heart,
  _ => Lucide.star,
};

Map<String, String> get habitIconNames => {
  'MOSQUE': tr('صلاة', 'Prayer'),
  'BOOK': tr('قراءة', 'Reading'),
  'WATER': tr('مية', 'Water'),
  'GYM': tr('تمرين', 'Workout'),
  'WALK': tr('مشي', 'Walking'),
  'SLEEP': tr('نوم', 'Sleep'),
  'STUDY': tr('مذاكرة', 'Study'),
  'MONEY': tr('فلوس', 'Money'),
  'HEART': tr('صحة', 'Health'),
  'STAR': tr('حاجة تانية', 'Something else'),
};

List<(String, String)> get habitSuggestions => [
  ('MOSQUE', tr('صلاة الفجر في وقتها', 'Fajr prayer on time')),
  ('BOOK', tr('قراءة القرآن', 'Read the Quran')),
  ('WATER', tr('شرب 2 لتر مية', 'Drink 2 litres of water')),
  ('WALK', tr('مشي 20 دقيقة', 'Walk for 20 minutes')),
  ('SLEEP', tr('النوم بدري', 'Sleep early')),
  ('MONEY', tr('تسجيل مصاريف اليوم', 'Record today’s spending')),
];

/// "يوم", "يومين", "3 أيام", "11 يوم".
String dayCount(int count) => switch (count) {
  1 => tr('يوم', '1 day'),
  2 => tr('يومين', '2 days'),
  <= 10 && > 2 => tr('${formatCount(count)} أيام', '$count days'),
  _ => tr('${formatCount(count)} يوم', '$count days'),
};

String streakText(int streak) => streak == 0
    ? tr('لسه مفيش سلسلة', 'No streak yet')
    : tr('السلسلة: ${dayCount(streak)}', 'Streak: ${dayCount(streak)}');

String bestStreakText(int best) => best == 0
    ? streakText(0)
    : tr('أطول سلسلة: ${dayCount(best)}', 'Best: ${dayCount(best)}');

String perfectDaysNote(int count) => count == 0
    ? tr('لسه مفيش', 'None yet')
    : tr('عملت فيها كله', 'Everything done');

String percentText(int? percent) =>
    percent == null ? '–' : isolateLtr(formatPercent(percent));

String todayText(HabitCounts today) => today.due == 0
    ? tr('مفيش عادات مطلوبة النهارده', 'Nothing is due today')
    : tr(
        'عملت ${today.done} من ${today.due} النهارده',
        '${today.done} of ${today.due} done today',
      );

String comparisonText(int? percent, int? previous) {
  if (percent == null) {
    return tr('لسه مفيش أيام محسوبة', 'No days counted yet');
  }
  if (previous == null) {
    return tr('مفيش شهر قبله نقارن بيه', 'No earlier month to compare with');
  }
  if (percent == previous) {
    return tr('زي الشهر اللي قبله', 'Same as the month before');
  }
  final before = percentText(previous);
  return percent > previous
      ? tr(
          'أحسن من الشهر اللي قبله، كان $before',
          'Up from $before the month before',
        )
      : tr(
          'أقل من الشهر اللي قبله، كان $before',
          'Down from $before the month before',
        );
}

String dayKey(DateTime date) =>
    '${date.year}-${date.month.toString().padLeft(2, '0')}-'
    '${date.day.toString().padLeft(2, '0')}';

DateTime keyDate(String key) => DateTime.parse(key);

/// The server's weekday number of a day: 0 is Sunday.
int weekdayOf(String key) => keyDate(key).weekday % 7;

/// The column of a day in a week that starts on Saturday.
int weekColumn(String key) => (weekdayOf(key) + 1) % 7;

/// 1 January 2023 was a Sunday.
String weekdayName(int weekday) =>
    formatPattern('EEEE', DateTime(2023, 1, 1 + weekday));

String dayTitle(String key) => formatPattern('EEEE d MMMM', keyDate(key));

String shortDay(String key) => formatPattern('d MMMM', keyDate(key));

String fullDay(String key) => formatPattern('d MMMM y', keyDate(key));

String monthName(String month) => formatPattern('MMMM', keyDate('$month-01'));

String monthTitle(String month) =>
    formatPattern('MMMM y', keyDate('$month-01'));

String shiftMonth(String month, int by) {
  final date = keyDate('$month-01');
  return dayKey(DateTime(date.year, date.month + by)).substring(0, 7);
}

/// A day the habit counts on, in the server's words: scheduled or ticked,
/// between its start and today.
bool countsOn(Habit habit, String date, bool checked) =>
    date.compareTo(habit.startsOn) >= 0 &&
    (checked || habit.weekdays.contains(weekdayOf(date)));
