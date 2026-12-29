import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/localization/app_language.dart';
import '../../../core/network/api_client.dart';

enum OrganizerKind {
  task('TASK', 'مهام', 'مهمة'),
  appointment('APPOINTMENT', 'مواعيد', 'موعد');

  const OrganizerKind(this.wire, this._plural, this._singular);
  final String wire;
  final String _plural;
  final String _singular;
  String get plural => this == OrganizerKind.task
      ? tr(_plural, 'tasks')
      : tr(_plural, 'appointments');
  String get singular => this == OrganizerKind.task
      ? tr(_singular, 'task')
      : tr(_singular, 'appointment');
}

enum OrganizerPriority {
  normal('NORMAL', 'عادي'),
  important('IMPORTANT', 'مهم');

  const OrganizerPriority(this.wire, this._label);
  final String wire;
  final String _label;
  String get label =>
      tr(_label, this == OrganizerPriority.normal ? 'Normal' : 'Important');
}

class OrganizerItem {
  const OrganizerItem({
    required this.id,
    required this.title,
    required this.kind,
    required this.dueAt,
    required this.priority,
    required this.completed,
    required this.amount,
    required this.currency,
    this.reserved = false,
    this.remindAt,
  });

  factory OrganizerItem.fromJson(Json json) => OrganizerItem(
    id: json['id']! as String,
    title: json['title']! as String,
    kind: OrganizerKind.values.firstWhere((v) => v.wire == json['kind']),
    dueAt: json['dueAt'] == null
        ? null
        : DateTime.parse(json['dueAt']! as String).toLocal(),
    priority: OrganizerPriority.values.firstWhere(
      (v) => v.wire == json['priority'],
    ),
    completed: json['completed']! as bool,
    amount: (json['amount'] as num?)?.toInt(),
    currency: json['currency'] as String?,
    reserved: json['reserved'] as bool? ?? false,
    remindAt: json['remindAt'] == null
        ? null
        : DateTime.parse(json['remindAt']! as String).toLocal(),
  );

  final String id;
  final String title;
  final OrganizerKind kind;
  final DateTime? dueAt;
  final OrganizerPriority priority;
  final bool completed;
  final int? amount;
  final String? currency;
  final bool reserved;
  final DateTime? remindAt;
}

class OrganizerRepository {
  OrganizerRepository(this._api);
  final ApiClient _api;

  Future<List<OrganizerItem>> list() async {
    final body = await _api.get('/tasks');
    return (body['items']! as List<Object?>)
        .map((item) => OrganizerItem.fromJson(item! as Json))
        .toList(growable: false);
  }

  Future<void> create(Json body) async {
    await _api.post('/tasks', body);
  }

  Future<void> update(String id, Json body) async {
    await _api.patch('/tasks/$id', body);
  }

  Future<void> reserve(String id, bool reserved) async {
    await _api.post('/tasks/$id/reserve', {'reserved': reserved});
  }

  Future<void> reminder(String id, DateTime? remindAt) async {
    await _api.post('/tasks/$id/reminder', {
      'remindAt': remindAt?.toUtc().toIso8601String(),
    });
  }

  Future<void> delete(String id) => _api.delete('/tasks/$id');
}

final organizerRepositoryProvider = Provider<OrganizerRepository>(
  (ref) => OrganizerRepository(ref.watch(apiClientProvider)),
);

final organizerItemsProvider = FutureProvider.autoDispose<List<OrganizerItem>>(
  (ref) => ref.watch(organizerRepositoryProvider).list(),
  retry: (count, error) => null,
);
