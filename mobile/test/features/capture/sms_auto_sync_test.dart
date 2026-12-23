import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/core/capture/bank_sms_channel.dart';
import 'package:naseh/core/capture/native_capture_bridge.dart';
import 'package:naseh/features/capture/application/sms_auto_sync.dart';
import 'package:naseh/features/capture/data/sms_sync_repository.dart';

import '../../helpers.dart';

class FakeSmsRepository extends Fake implements SmsSyncRepository {
  FakeSmsRepository({this.autoRecord = true, List<BankSender>? senders})
    : senders =
          senders ??
          const [
            BankSender(id: 's1', sender: 'ADIB EG', defaultAccountId: 'acc-1'),
          ];

  bool autoRecord;
  List<BankSender> senders;
  final synced = <List<BankSmsMessage>>[];
  final autoRecordCalls = <bool>[];
  final added = <String>[];
  Object? syncError;

  SmsSettings get current => SmsSettings(
    autoRecord: autoRecord,
    consentedAt: autoRecord ? DateTime.utc(2026, 12, 20) : null,
    senders: senders,
    maxSenders: null,
  );

  @override
  Future<SmsSettings> settings() async => current;

  @override
  Future<SmsSettings> setAutoRecord({required bool enabled}) async {
    autoRecordCalls.add(enabled);
    autoRecord = enabled;
    return current;
  }

  @override
  Future<BankSender> addSender(String sender, {String? accountId}) async {
    added.add(sender);
    final row = BankSender(
      id: 's${senders.length + 1}',
      sender: sender,
      defaultAccountId: null,
    );
    senders = [...senders, row];
    return row;
  }

  @override
  Future<void> removeSender(String id) async {
    senders = [
      for (final sender in senders)
        if (sender.id != id) sender,
    ];
  }

  @override
  Future<SmsSyncResult> sync(List<BankSmsMessage> messages) async {
    if (syncError case final error?) throw error;
    synced.add(messages);
    return SmsSyncResult(recorded: messages.length, pendingTotal: 2);
  }
}

class FakeBankSms extends Fake implements BankSmsChannel {
  FakeBankSms({this.granted = true, this.grantOnRequest = true});

  bool granted;
  bool grantOnRequest;
  List<BankSmsMessage> inbox = [];
  List<BankSmsMessage> queue = [];
  Map<String, DateTime>? lastSince;
  final configured = <({List<String> senders, bool enabled})>[];
  final acknowledged = <String>[];

  @override
  Future<bool> hasPermission() async => granted;

  @override
  Future<bool> requestPermission() async => granted = grantOnRequest;

  @override
  Future<void> configure({
    required List<String> senders,
    required bool enabled,
  }) async {
    configured.add((senders: senders, enabled: enabled));
    if (!enabled) queue.clear();
  }

  @override
  Future<List<BankSmsMessage>> readSince(Map<String, DateTime> since) async {
    lastSince = since;
    return [
      for (final message in inbox)
        if (!message.receivedAt.isBefore(since[message.sender]!)) message,
    ];
  }

  @override
  Future<List<BankSmsMessage>> peekQueue() async => List.of(queue);

  @override
  Future<void> acknowledgeQueue(List<String> ids) async {
    acknowledged.addAll(ids);
    queue.removeWhere((message) => ids.contains(message.id));
  }
}

BankSmsMessage message(String body, DateTime at, {String sender = 'ADIB EG'}) =>
    BankSmsMessage(id: body, sender: sender, body: body, receivedAt: at);

void main() {
  final now = DateTime.utc(2026, 12, 22, 12);

  SmsAutoSync build(
    FakeSmsRepository repository,
    FakeBankSms channel,
    MemorySecureStore store,
  ) => SmsAutoSync(
    repository: repository,
    channel: channel,
    cursors: SmsCursorStore(store),
    now: () => now,
  );

  test('sends inbox and queued messages once, then only newer ones', () async {
    final repository = FakeSmsRepository();
    final channel = FakeBankSms()
      ..inbox = [
        message('in 1', now.subtract(const Duration(hours: 2))),
        message('three days old', now.subtract(const Duration(days: 3))),
        message('too old', now.subtract(const Duration(days: 31))),
      ]
      ..queue = [
        BankSmsMessage(
          id: 'queued-1',
          sender: 'ADIB EG',
          body: 'in 1',
          receivedAt: now.subtract(const Duration(hours: 2)),
        ),
        BankSmsMessage(
          id: 'queued-2',
          sender: 'ADIB EG',
          body: 'queued',
          receivedAt: now.subtract(const Duration(hours: 1)),
        ),
        message('other', now, sender: 'Vodafone'),
      ];
    final store = MemorySecureStore();
    final sync = build(repository, channel, store);

    final first = await sync.run('user-1');

    expect(first?.recorded, 3);
    expect(repository.synced.single.map((m) => m.body), [
      'three days old',
      'in 1',
      'queued',
    ]);
    expect(channel.lastSince!['ADIB EG'], now.subtract(smsFirstSyncLookback));
    expect(channel.configured.last.senders, ['ADIB EG']);
    expect(channel.configured.last.enabled, isTrue);

    channel.inbox = [
      ...channel.inbox,
      message('new', now.add(const Duration(minutes: 5))),
    ];
    await sync.run('user-1');
    expect(repository.synced.last.map((m) => m.body), ['new']);
  });

  test('keeps the cursor when the server call fails', () async {
    final repository = FakeSmsRepository()..syncError = Exception('offline');
    final channel = FakeBankSms()
      ..inbox = [message('in 1', now.subtract(const Duration(hours: 2)))];
    final store = MemorySecureStore();
    final sync = build(repository, channel, store);

    await expectLater(sync.run('user-1'), throwsException);
    expect(store.values, isEmpty);

    repository.syncError = null;
    await sync.run('user-1');
    expect(repository.synced.single.single.body, 'in 1');
  });

  test(
    'keeps queued bodies until server acceptance and acknowledges them then',
    () async {
      final repository = FakeSmsRepository()..syncError = Exception('offline');
      final queued = BankSmsMessage(
        id: 'queued-1',
        sender: 'ADIB EG',
        body: 'queued',
        receivedAt: now,
      );
      final channel = FakeBankSms()..queue = [queued];
      final sync = build(repository, channel, MemorySecureStore());
      await expectLater(sync.run('user-1'), throwsException);
      expect(channel.queue, [queued]);
      expect(channel.acknowledged, isEmpty);
      repository.syncError = null;
      await sync.run('user-1');
      expect(channel.queue, isEmpty);
      expect(channel.acknowledged, ['queued-1']);
    },
  );

  test('re-reads the cursor timestamp and distinguishes SMS ids', () async {
    final repository = FakeSmsRepository();
    final at = now.subtract(const Duration(hours: 1));
    final channel = FakeBankSms()
      ..inbox = [
        BankSmsMessage(
          id: '1',
          sender: 'ADIB EG',
          body: 'same',
          receivedAt: at,
        ),
      ];
    final sync = build(repository, channel, MemorySecureStore());
    await sync.run('user-1');
    channel.inbox = [
      BankSmsMessage(id: '1', sender: 'ADIB EG', body: 'same', receivedAt: at),
      BankSmsMessage(id: '2', sender: 'ADIB EG', body: 'same', receivedAt: at),
    ];
    await sync.run('user-1');
    expect(repository.synced.last.single.id, '2');
  });

  test('sign-out disables native capture and clears the user cursor', () async {
    final repository = FakeSmsRepository();
    final channel = FakeBankSms()..inbox = [message('first', now)];
    final store = MemorySecureStore();
    final sync = build(repository, channel, store);
    await sync.run('user-1');
    expect(store.values, isNotEmpty);
    channel.queue = [
      BankSmsMessage(
        id: 'queued-pending',
        sender: 'ADIB EG',
        body: 'pending',
        receivedAt: now,
      ),
    ];
    await sync.clearForSignOut('user-1');
    expect(channel.configured.last.senders, isEmpty);
    expect(channel.configured.last.enabled, isFalse);
    expect(store.values, isEmpty);
    expect(channel.queue, isEmpty);
  });

  test(
    'does nothing when auto-record is off or permission is missing',
    () async {
      final off = FakeSmsRepository(autoRecord: false);
      final channel = FakeBankSms()
        ..inbox = [message('in 1', now.subtract(const Duration(hours: 1)))];
      expect(
        await build(off, channel, MemorySecureStore()).run('user-1'),
        isNull,
      );
      expect(channel.configured.last.enabled, isFalse);
      expect(off.synced, isEmpty);

      final on = FakeSmsRepository();
      channel.granted = false;
      expect(
        await build(on, channel, MemorySecureStore()).run('user-1'),
        isNull,
      );
      expect(on.synced, isEmpty);
    },
  );

  test('describes the sync result in one quiet line', () {
    expect(
      smsSyncNotice(const SmsSyncResult(recorded: 3, pendingTotal: 1)),
      'اتسجلت 3 عمليات من رسايل البنك · 1 مستنية مراجعتك',
    );
    expect(
      smsSyncNotice(const SmsSyncResult(recorded: 1)),
      'اتسجلت عملية من رسايل البنك',
    );
    expect(
      smsSyncNotice(const SmsSyncResult(pending: 2, pendingTotal: 4)),
      'فيه 4 عمليات من رسايل البنك مستنية مراجعتك',
    );
    expect(smsSyncNotice(const SmsSyncResult(duplicates: 2)), isNull);
  });
}
