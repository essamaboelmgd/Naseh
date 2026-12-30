import 'dart:async';

import 'package:dio/dio.dart';
import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/features/habits/presentation/habit_text.dart';

const today = '2026-12-30';

/// The server's month, worked out the simple way the fixture needs.
class HabitsTestApi extends ApiClient {
  HabitsTestApi() : super(Dio());

  final habits = <Json>[
    habit(
      'quran',
      'قراءة القرآن',
      'BOOK',
      streak: 7,
      checked: ['2026-12-27', '2026-12-28', '2026-12-29'],
    ),
    habit('walk', 'مشي 20 دقيقة', 'WALK', streak: 2, checked: ['2026-12-29']),
    habit('water', 'شرب 2 لتر مية', 'WATER', streak: 0),
  ];

  final calls = <(String, String, Object?)>[];
  bool failReads = false;
  bool failWrites = false;

  /// Reads answer with the month as it was, like a copy kept on the phone.
  bool stale = false;
  Json? _kept;

  /// When set, writes wait here so a test can look at the screen meanwhile.
  List<Completer<void>>? held;

  /// When set, reads wait here.
  Completer<void>? heldRead;

  static Json habit(
    String id,
    String title,
    String icon, {
    int streak = 0,
    List<String> checked = const [],
  }) => {
    'id': id,
    'title': title,
    'icon': icon,
    'weekdays': [...everyDay],
    'startsOn': '2026-12-01',
    'streak': streak,
    'bestStreak': 12,
    'due': 30,
    'done': checked.length,
    'percent': checked.length * 100 ~/ 30,
    'checkedDays': [...checked],
  };

  Json _counts(String date) {
    final done = habits
        .where((h) => (h['checkedDays'] as List).contains(date))
        .length;
    final due = date.compareTo(today) > 0 ? 0 : habits.length;
    return {
      'due': due,
      'done': done,
      'percent': due == 0 ? null : done * 100 ~/ due,
    };
  }

  Future<void> _write() async {
    final waiting = held;
    if (waiting != null) {
      final gate = Completer<void>();
      waiting.add(gate);
      await gate.future;
    }
    if (failWrites) throw const ApiException.network();
  }

  @override
  Future<Json> get(String path, {Map<String, Object?>? query}) async {
    calls.add(('GET', path, query));
    await heldRead?.future;
    if (failReads) throw const ApiException.network();
    if (stale && _kept != null) return _kept!;
    final month = query?['month'] as String? ?? today.substring(0, 7);
    final first = keyDate('$month-01');
    final length = DateTime(first.year, first.month + 1, 0).day;
    return _kept = {
      'month': month,
      'today': today,
      'summary': {
        'due': 90,
        'done': 60,
        'percent': 72,
        'perfectDays': 11,
        'previousPercent': 64,
      },
      'todaySummary': _counts(today),
      'days': [
        for (var day = 1; day <= length; day++)
          {
            'date': dayKey(DateTime(first.year, first.month, day)),
            ..._counts(dayKey(DateTime(first.year, first.month, day))),
          },
      ],
      'habits': [
        for (final h in habits)
          {
            ...h,
            'checkedDays': [...h['checkedDays'] as List],
          },
      ],
    };
  }

  @override
  Future<Json> post(String path, [Object? body]) async {
    calls.add(('POST', path, body));
    await _write();
    final sent = body! as Json;
    final created = {
      ...habit('new', sent['title'] as String, sent['icon'] as String),
      ...sent,
    };
    habits.add(created);
    return created;
  }

  @override
  Future<Json> patch(String path, Object body) async {
    calls.add(('PATCH', path, body));
    await _write();
    final found = habits.firstWhere((h) => path == '/habits/${h['id']}');
    return found..addAll(body as Json);
  }

  @override
  Future<Json> put(String path, Object body) async {
    calls.add(('PUT', path, body));
    await _write();
    if (path == '/habits/order') {
      final ids = (body as Json)['ids'] as List;
      habits.sort((a, b) => ids.indexOf(a['id']) - ids.indexOf(b['id']));
      return {};
    }
    final parts = path.split('/');
    final checked =
        habits.firstWhere((h) => h['id'] == parts[2])['checkedDays'] as List;
    checked.remove(parts[4]);
    if ((body as Json)['done'] == true) checked.add(parts[4]);
    return {'date': parts[4], 'done': body['done']};
  }

  @override
  Future<void> delete(String path, {Object? body}) async {
    calls.add(('DELETE', path, null));
    await _write();
    habits.removeWhere((h) => path == '/habits/${h['id']}');
  }
}
