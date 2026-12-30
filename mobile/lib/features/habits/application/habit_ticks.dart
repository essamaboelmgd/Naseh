import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_exception.dart';
import '../data/habits_repository.dart';

/// Ticks the person has made that the server's month does not show yet.
/// Percentages and streaks are never worked out here.
class HabitTicks extends Notifier<Map<(String, String), bool>> {
  final _queue = <(String, String), Future<void>>{};
  final _latest = <(String, String), int>{};
  final _saved = <(String, String), bool>{};

  @override
  Map<(String, String), bool> build() => const {};

  /// Shows the tick at once and sends it. Ticks of one day go in order, other
  /// days do not wait. Completes with the message to show when it failed.
  Future<String?> set(
    String id,
    String date,
    bool done, {
    required String? month,
  }) {
    final key = (id, date);
    final turn = (_latest[key] ?? 0) + 1;
    _latest[key] = turn;
    state = {...state, key: done};
    final repository = ref.read(habitsRepositoryProvider);
    final result = (_queue[key] ?? Future<void>.value()).then((_) async {
      String? failure;
      try {
        await repository.tick(id, date, done);
        _saved[key] = done;
      } catch (error) {
        failure = errorMessage(error);
        if (ref.mounted && _latest[key] == turn) _restore(key);
      }
      // The caller hears of a failure now; the month catches up on its own.
      if (ref.mounted) unawaited(_refresh(key, turn, month));
      return failure;
    });
    _queue[key] = result;
    return result;
  }

  void _restore((String, String) key) {
    final saved = _saved[key];
    state = saved == null ? ({...state}..remove(key)) : {...state, key: saved};
  }

  bool _isOlder(HabitMonth month, (String, String) key) {
    final (id, date) = key;
    final saved = _saved[key];
    if (saved == null || !date.startsWith(month.month)) return false;
    return month.habits.any(
      (habit) => habit.id == id && habit.checkedDays.contains(date) != saved,
    );
  }

  /// Drops the local tick once the month on screen agrees with it. A failed
  /// refresh, or an older month read from the phone, keeps it.
  Future<void> _refresh((String, String) key, int turn, String? month) async {
    try {
      ref.invalidate(habitMonthProvider);
      final fresh = await ref.read(habitMonthProvider(month).future);
      if (_isOlder(fresh, key)) return;
    } catch (_) {
      return;
    }
    if (ref.mounted && _latest[key] == turn) {
      _saved.remove(key);
      state = {...state}..remove(key);
    }
  }
}

final habitTicksProvider =
    NotifierProvider.autoDispose<HabitTicks, Map<(String, String), bool>>(
      HabitTicks.new,
    );

bool isChecked(Map<(String, String), bool> ticks, Habit habit, String date) =>
    ticks[(habit.id, date)] ?? habit.checkedDays.contains(date);
