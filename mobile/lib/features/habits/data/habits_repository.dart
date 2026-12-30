import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';

class Habit {
  const Habit({
    required this.id,
    required this.title,
    required this.icon,
    required this.weekdays,
    required this.startsOn,
    this.streak = 0,
    this.bestStreak = 0,
    this.due = 0,
    this.done = 0,
    this.percent,
    this.checkedDays = const [],
  });
  factory Habit.fromJson(Json j) => Habit(
    id: j['id'] as String,
    title: j['title'] as String,
    icon: j['icon'] as String,
    weekdays: (j['weekdays'] as List).cast<int>(),
    startsOn: j['startsOn'] as String,
    streak: j['streak'] as int? ?? 0,
    bestStreak: j['bestStreak'] as int? ?? 0,
    due: j['due'] as int? ?? 0,
    done: j['done'] as int? ?? 0,
    percent: j['percent'] as int?,
    checkedDays: (j['checkedDays'] as List? ?? []).cast<String>(),
  );
  final String id, title, icon, startsOn;
  final List<int> weekdays;
  final int streak, bestStreak, due, done;
  final int? percent;
  final List<String> checkedDays;
}

class HabitCounts {
  const HabitCounts(this.due, this.done, this.percent);
  factory HabitCounts.fromJson(Json j) =>
      HabitCounts(j['due'] as int, j['done'] as int, j['percent'] as int?);
  final int due, done;
  final int? percent;
}

class HabitDay {
  const HabitDay(this.date, this.counts);
  factory HabitDay.fromJson(Json j) =>
      HabitDay(j['date'] as String, HabitCounts.fromJson(j));
  final String date;
  final HabitCounts counts;
}

class HabitMonth {
  const HabitMonth({
    required this.month,
    required this.today,
    required this.summary,
    required this.todaySummary,
    required this.days,
    required this.habits,
    required this.perfectDays,
    this.previousPercent,
  });
  factory HabitMonth.fromJson(Json j) {
    final summary = j['summary'] as Json;
    return HabitMonth(
      month: j['month'] as String,
      today: j['today'] as String,
      summary: HabitCounts.fromJson(summary),
      todaySummary: HabitCounts.fromJson(j['todaySummary'] as Json),
      days: (j['days'] as List)
          .map((v) => HabitDay.fromJson(v as Json))
          .toList(),
      habits: (j['habits'] as List)
          .map((v) => Habit.fromJson(v as Json))
          .toList(),
      perfectDays: summary['perfectDays'] as int,
      previousPercent: summary['previousPercent'] as int?,
    );
  }
  final String month, today;
  final HabitCounts summary, todaySummary;
  final List<HabitDay> days;
  final List<Habit> habits;
  final int perfectDays;
  final int? previousPercent;
}

class HabitsRepository {
  const HabitsRepository(this.api);
  final ApiClient api;
  Future<HabitMonth> month(String? month) async => HabitMonth.fromJson(
    await api.get('/habits', query: month == null ? null : {'month': month}),
  );
  Future<Habit> add(Json body) async =>
      Habit.fromJson(await api.post('/habits', body));
  Future<Habit> edit(String id, Json body) async =>
      Habit.fromJson(await api.patch('/habits/$id', body));
  Future<void> remove(String id) => api.delete('/habits/$id');
  Future<void> order(List<String> ids) async {
    await api.put('/habits/order', {'ids': ids});
  }

  Future<void> tick(String id, String day, bool done) async {
    await api.put('/habits/$id/days/$day', {'done': done});
  }
}

final habitsRepositoryProvider = Provider<HabitsRepository>(
  (ref) => HabitsRepository(ref.watch(apiClientProvider)),
);
final habitMonthProvider = FutureProvider.autoDispose
    .family<HabitMonth, String?>(
      (ref, month) => ref.watch(habitsRepositoryProvider).month(month),
      retry: (count, error) => null,
    );
