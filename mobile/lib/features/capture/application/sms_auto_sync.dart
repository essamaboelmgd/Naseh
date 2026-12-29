import 'dart:convert';
import '../../../core/localization/app_language.dart';

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/capture/bank_sms_channel.dart';
import '../../../core/capture/native_capture_bridge.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/storage/secure_store.dart';
import '../data/sms_sync_repository.dart';

/// How far back the first sync of a sender reads.
const smsFirstSyncLookback = Duration(days: 30);

String normalizeBankSender(String sender) =>
    sender.toLowerCase().replaceAll(RegExp(r'\s+'), '');

/// Per-user, per-sender time of the newest message already sent to the server.
class SmsCursorStore {
  const SmsCursorStore(this._store);
  final SecureStore _store;

  String _key(String userId) => 'naseh.smsCursors.$userId';

  Future<Map<String, DateTime>> read(String userId) async {
    final raw = await _store.read(_key(userId));
    if (raw == null) return {};
    try {
      final decoded = jsonDecode(raw) as Map<String, Object?>;
      return {
        for (final entry in decoded.entries)
          if (entry.value case final int millis)
            entry.key: DateTime.fromMillisecondsSinceEpoch(millis, isUtc: true),
      };
    } on FormatException {
      return {};
    }
  }

  Future<void> write(String userId, Map<String, DateTime> cursors) =>
      _store.write(
        _key(userId),
        jsonEncode({
          for (final entry in cursors.entries)
            entry.key: entry.value.millisecondsSinceEpoch,
        }),
      );

  Future<void> clear(String userId) => _store.delete(_key(userId));

  Future<Map<String, Set<String>>> readIds(String userId) async {
    final raw = await _store.read('${_key(userId)}.ids');
    if (raw == null) return {};
    try {
      final decoded = jsonDecode(raw) as Map<String, Object?>;
      return {
        for (final entry in decoded.entries)
          if (entry.value is List)
            entry.key: (entry.value as List).whereType<String>().toSet(),
      };
    } on FormatException {
      return {};
    }
  }

  Future<void> writeIds(String userId, Map<String, Set<String>> ids) =>
      _store.write(
        '${_key(userId)}.ids',
        jsonEncode({
          for (final entry in ids.entries) entry.key: entry.value.toList(),
        }),
      );

  Future<void> clearIds(String userId) => _store.delete('${_key(userId)}.ids');
}

/// Sends new messages from registered bank senders to the server, which
/// records clear ones and stages the rest for review.
class SmsAutoSync {
  SmsAutoSync({
    required SmsSyncRepository repository,
    required BankSmsChannel channel,
    required SmsCursorStore cursors,
    DateTime Function()? now,
  }) : _repository = repository,
       _channel = channel,
       _cursors = cursors,
       _now = now ?? DateTime.now;

  final SmsSyncRepository _repository;
  final BankSmsChannel _channel;
  final SmsCursorStore _cursors;
  final DateTime Function() _now;
  Future<SmsSyncResult?>? _running;

  /// Null when auto-record is off, no sender is registered or Android has no
  /// permission. Concurrent calls share one run.
  Future<SmsSyncResult?> run(String userId) =>
      _running ??= _run(userId).whenComplete(() => _running = null);

  Future<void> clearForSignOut(String userId) async {
    await _channel.configure(senders: const [], enabled: false);
    try {
      await _running;
    } on Object {
      // A failed sync has no cursor changes to preserve.
    }
    await _channel.configure(senders: const [], enabled: false);
    await _cursors.clear(userId);
    await _cursors.clearIds(userId);
  }

  Future<SmsSyncResult?> _run(String userId) async {
    final settings = await _repository.settings();
    final senders = [for (final sender in settings.senders) sender.sender];
    await _channel.configure(senders: senders, enabled: settings.autoRecord);
    if (!settings.autoRecord || senders.isEmpty) return null;
    if (!await _channel.hasPermission()) return null;

    final cursors = await _cursors.read(userId);
    final boundaryIds = await _cursors.readIds(userId);
    final firstSync = _now().toUtc().subtract(smsFirstSyncLookback);
    final registered = {for (final s in senders) normalizeBankSender(s)};
    final inbox =
        (await _channel.readSince({
          for (final sender in senders)
            sender: cursors[normalizeBankSender(sender)] ?? firstSync,
        })).where((message) {
          final key = normalizeBankSender(message.sender);
          return message.receivedAt != cursors[key] ||
              !(boundaryIds[key]?.contains(message.id) ?? false);
        }).toList();
    final queue = (await _channel.peekQueue())
        .where((m) => registered.contains(normalizeBankSender(m.sender)))
        .toList();
    final messages = _unique([...inbox, ...queue]);
    if (messages.isEmpty) return const SmsSyncResult();

    var total = const SmsSyncResult();
    for (var i = 0; i < messages.length; i += SmsSyncRepository.maxBatch) {
      final end = (i + SmsSyncRepository.maxBatch).clamp(0, messages.length);
      final batch = messages.sublist(i, end);
      total += await _repository.sync(batch);
      for (final message in batch) {
        final key = normalizeBankSender(message.sender);
        final current = cursors[key];
        if (current == null || message.receivedAt.isAfter(current)) {
          cursors[key] = message.receivedAt;
          boundaryIds[key] = <String>{};
        }
        if (!message.id.startsWith('queued-')) {
          boundaryIds.putIfAbsent(key, () => <String>{}).add(message.id);
        }
      }
      await _cursors.write(userId, cursors);
      await _cursors.writeIds(userId, boundaryIds);
    }
    final sent = {
      for (final message in messages)
        '${normalizeBankSender(message.sender)}|${message.receivedAt.millisecondsSinceEpoch}|${message.body}',
    };
    await _channel.acknowledgeQueue([
      for (final message in queue)
        if (sent.contains(
          '${normalizeBankSender(message.sender)}|${message.receivedAt.millisecondsSinceEpoch}|${message.body}',
        ))
          message.id,
    ]);
    return total;
  }

  List<BankSmsMessage> _unique(List<BankSmsMessage> messages) {
    final seen = <String>{};
    final inboxBodies = <String>{};
    final unique = <BankSmsMessage>[];
    for (final message in messages) {
      final sender = normalizeBankSender(message.sender);
      final bodyKey =
          '$sender|${message.receivedAt.millisecondsSinceEpoch}|${message.body}';
      if (!seen.add('$sender|${message.id}')) continue;
      if (message.id.startsWith('queued-') && inboxBodies.contains(bodyKey)) {
        continue;
      }
      if (!message.id.startsWith('queued-')) inboxBodies.add(bodyKey);
      unique.add(message);
    }
    unique.sort((a, b) => a.receivedAt.compareTo(b.receivedAt));
    return unique;
  }
}

/// The quiet line shown after a sync, or null when nothing new happened.
String? smsSyncNotice(SmsSyncResult result) {
  final waiting = result.pendingTotal > 0
      ? tr(
          ' · ${result.pendingTotal} مستنية مراجعتك',
          ' · ${result.pendingTotal} awaiting your review',
        )
      : '';
  if (result.recorded == 1) {
    return tr(
      'اتسجلت عملية من رسايل البنك$waiting',
      'A transaction from a bank message was recorded$waiting',
    );
  }
  if (result.recorded > 1) {
    return tr(
      'اتسجلت ${result.recorded} عمليات من رسايل البنك$waiting',
      '${result.recorded} transactions from bank messages were recorded$waiting',
    );
  }
  if (result.pending > 0) {
    return tr(
      'فيه ${result.pendingTotal} عمليات من رسايل البنك مستنية مراجعتك',
      '${result.pendingTotal} transactions from bank messages are awaiting your review',
    );
  }
  return null;
}

final smsAutoSyncProvider = Provider<SmsAutoSync>(
  (ref) => SmsAutoSync(
    repository: ref.watch(smsSyncRepositoryProvider),
    channel: ref.watch(bankSmsChannelProvider),
    cursors: SmsCursorStore(ref.watch(secureStoreProvider)),
  ),
);

/// Runs a sync for the app shell; network and platform failures wait for the
/// next open.
Future<String?> runSmsAutoSync(SmsAutoSync sync, String userId) async {
  try {
    final result = await sync.run(userId);
    return result == null ? null : smsSyncNotice(result);
  } on ApiException {
    return null;
  } on PlatformException {
    return null;
  }
}
