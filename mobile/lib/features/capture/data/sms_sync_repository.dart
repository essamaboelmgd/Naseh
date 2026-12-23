import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/capture/native_capture_bridge.dart';
import '../../../core/network/api_client.dart';

class BankSender {
  const BankSender({
    required this.id,
    required this.sender,
    required this.defaultAccountId,
  });

  factory BankSender.fromJson(Json json) => BankSender(
    id: json['id']! as String,
    sender: json['sender']! as String,
    defaultAccountId: json['defaultAccountId'] as String?,
  );

  final String id;

  /// The name exactly as it shows above the bank's messages.
  final String sender;
  final String? defaultAccountId;
}

class SmsSettings {
  const SmsSettings({
    required this.autoRecord,
    required this.consentedAt,
    required this.senders,
    required this.maxSenders,
  });

  factory SmsSettings.fromJson(Json json) => SmsSettings(
    autoRecord: json['autoRecord']! as bool,
    consentedAt: switch (json['consentedAt']) {
      final String value => DateTime.parse(value),
      _ => null,
    },
    senders: (json['senders']! as List<Object?>)
        .map((item) => BankSender.fromJson(item! as Json))
        .toList(growable: false),
    maxSenders: json['maxSenders'] as int?,
  );

  final bool autoRecord;
  final DateTime? consentedAt;
  final List<BankSender> senders;

  /// Null means the plan allows any number of senders.
  final int? maxSenders;

  bool get canAddSender => maxSenders == null || senders.length < maxSenders!;
}

class SmsSyncResult {
  const SmsSyncResult({
    this.recorded = 0,
    this.pending = 0,
    this.duplicates = 0,
    this.ignored = 0,
    this.pendingTotal = 0,
  });

  factory SmsSyncResult.fromJson(Json json) => SmsSyncResult(
    recorded: json['recorded']! as int,
    pending: json['pending']! as int,
    duplicates: json['duplicates']! as int,
    ignored: json['ignored']! as int,
    pendingTotal: json['pendingTotal']! as int,
  );

  final int recorded;
  final int pending;
  final int duplicates;
  final int ignored;

  /// Every bank-message candidate still waiting for review.
  final int pendingTotal;

  SmsSyncResult operator +(SmsSyncResult other) => SmsSyncResult(
    recorded: recorded + other.recorded,
    pending: pending + other.pending,
    duplicates: duplicates + other.duplicates,
    ignored: ignored + other.ignored,
    pendingTotal: other.pendingTotal,
  );
}

class SmsSyncRepository {
  const SmsSyncRepository(this._api);
  final ApiClient _api;

  /// Most messages the server takes in one sync call.
  static const maxBatch = 200;

  Future<SmsSettings> settings() async =>
      SmsSettings.fromJson(await _api.get('/capture/sms/settings'));

  Future<SmsSettings> setAutoRecord({required bool enabled}) async =>
      SmsSettings.fromJson(
        await _api.put('/capture/sms/auto-record', {'enabled': enabled}),
      );

  Future<BankSender> addSender(String sender, {String? accountId}) async =>
      BankSender.fromJson(
        await _api.post('/capture/sms/senders', {
          'sender': sender,
          'defaultAccountId': ?accountId,
        }),
      );

  Future<BankSender> setSenderAccount(String id, String? accountId) async =>
      BankSender.fromJson(
        await _api.patch('/capture/sms/senders/$id', {
          'defaultAccountId': accountId,
        }),
      );

  Future<void> removeSender(String id) =>
      _api.delete('/capture/sms/senders/$id');

  Future<SmsSyncResult> sync(List<BankSmsMessage> messages) async =>
      SmsSyncResult.fromJson(
        await _api.post('/capture/sms/sync', {
          'messages': [
            for (final message in messages)
              {
                'sender': message.sender,
                'text': message.body,
                'receivedAt': message.receivedAt.toUtc().toIso8601String(),
              },
          ],
        }),
      );
}

final smsSyncRepositoryProvider = Provider<SmsSyncRepository>(
  (ref) => SmsSyncRepository(ref.watch(apiClientProvider)),
);

final smsSettingsProvider = FutureProvider.autoDispose<SmsSettings>(
  (ref) => ref.watch(smsSyncRepositoryProvider).settings(),
  retry: (_, _) => null,
);
