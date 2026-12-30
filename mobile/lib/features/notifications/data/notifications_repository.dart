import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';

enum NasehNotificationKind {
  budget('BUDGET'),
  price('PRICE'),
  reminder('REMINDER'),
  general('GENERAL');

  const NasehNotificationKind(this.wire);
  final String wire;

  static NasehNotificationKind parse(Object? value) =>
      values.firstWhere((kind) => kind.wire == value, orElse: () => general);
}

class NasehNotification {
  const NasehNotification({
    required this.id,
    required this.title,
    required this.body,
    required this.kind,
    required this.read,
    required this.createdAt,
    this.link,
  });

  factory NasehNotification.fromJson(Json json) => NasehNotification(
    id: json['id']! as String,
    title: json['title']! as String,
    body: json['body']! as String,
    kind: NasehNotificationKind.parse(json['kind']),
    read: json['read']! as bool,
    createdAt: DateTime.parse(json['createdAt']! as String).toLocal(),
    link: json['link'] as String?,
  );

  final String id;
  final String title;
  final String body;
  final NasehNotificationKind kind;
  final bool read;
  final DateTime createdAt;

  /// A page of the app this notification is about.
  final String? link;

  NasehNotification asRead() => NasehNotification(
    id: id,
    title: title,
    body: body,
    kind: kind,
    read: true,
    createdAt: createdAt,
    link: link,
  );
}

class NotificationsPage {
  const NotificationsPage({required this.items, required this.unreadCount});

  factory NotificationsPage.fromJson(Json json) => NotificationsPage(
    items: (json['items']! as List<Object?>)
        .map((item) => NasehNotification.fromJson(item! as Json))
        .toList(growable: false),
    unreadCount: (json['unreadCount']! as num).toInt(),
  );

  final List<NasehNotification> items;
  final int unreadCount;
}

class NotificationsRepository {
  NotificationsRepository(this._api);
  final ApiClient _api;

  Future<NotificationsPage> load() async =>
      NotificationsPage.fromJson(await _api.get('/notifications'));

  Future<NasehNotification> read(String id) async => NasehNotification.fromJson(
    await _api.patch(
      '/notifications/${Uri.encodeComponent(id)}/read',
      const {},
    ),
  );

  Future<void> delete(String id) =>
      _api.delete('/notifications/${Uri.encodeComponent(id)}');

  Future<void> deleteRead() => _api.delete('/notifications');

  Future<int> readAll() async =>
      (await _api.post('/notifications/read-all'))['unreadCount']! as int;
}

final notificationsRepositoryProvider = Provider<NotificationsRepository>(
  (ref) => NotificationsRepository(ref.watch(apiClientProvider)),
);
