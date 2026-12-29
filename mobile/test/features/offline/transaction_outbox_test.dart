import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/core/network/connection_state.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/offline/application/outbox_runner.dart';
import 'package:naseh/features/offline/application/transaction_outbox.dart';
import 'package:naseh/features/offline/data/transaction_drafts.dart';

import '../../helpers.dart';
import '../../outbox_fixtures.dart';

const _offline = ApiException.network();
const _refused = ApiException(400, 'VALIDATION_FAILED', {'reason': 'ARCHIVED'});

Json _expense(int amount) => {
  'type': 'EXPENSE',
  'amount': amount,
  'accountId': 'acc-1',
  'categoryId': 'cat-food',
  'occurredAt': '2026-12-19T10:00:00.000Z',
};

class _LoggingStore extends MemorySecureStore {
  _LoggingStore(this.log);

  final List<String> log;

  @override
  Future<void> write(String key, String value) {
    log.add('save');
    return super.write(key, value);
  }
}

class _LoggingSync extends FakeDraftSync {
  _LoggingSync(this.log);

  final List<String> log;

  @override
  Future<Json> send(TransactionDraft draft) {
    log.add('send');
    return super.send(draft);
  }
}

class _SigningOutSync extends FakeDraftSync {
  late void Function() signOut;

  @override
  Future<Json> send(TransactionDraft draft) async {
    final answer = await super.send(draft);
    signOut();
    return answer;
  }
}

class _PingApi extends Fake implements ApiClient {
  int pings = 0;

  @override
  Future<Json> get(String path, {Map<String, Object?>? query}) async {
    pings++;
    throw _offline;
  }
}

void main() {
  Future<ProviderContainer> start(
    FakeDraftSync sync, {
    MemorySecureStore? store,
    ApiClient? api,
  }) async {
    final container = ProviderContainer(
      overrides: [
        ...outboxOverrides(sync: sync, store: store),
        if (api != null) apiClientProvider.overrideWithValue(api),
      ],
    );
    addTearDown(container.dispose);
    await container.read(sessionProvider.future);
    return container;
  }

  Future<List<TransactionDraft>> kept(ProviderContainer container) =>
      container.read(transactionDraftStoreProvider).list('user-1');

  test('saves on the phone before sending, then keeps nothing', () async {
    final log = <String>[];
    final container = await start(_LoggingSync(log), store: _LoggingStore(log));

    final result = await container
        .read(transactionOutboxProvider)
        .record(_expense(1200));

    expect(result, RecordResult.sent);
    expect(log.first, 'save');
    expect(log.last, 'send');
    expect(await kept(container), isEmpty);
  });

  test('a lost answer is sent again with the same id and body', () async {
    final sync = FakeDraftSync([], [_offline, null]);
    final container = await start(sync);
    final outbox = container.read(transactionOutboxProvider);

    expect(await outbox.record(_expense(1200)), RecordResult.queued);
    expect(await kept(container), hasLength(1));
    expect(await outbox.flush(), 1);

    expect(sync.attempts, hasLength(2));
    expect(sync.attempts.map((item) => item.id).toSet(), hasLength(1));
    expect(sync.attempts.last.transaction, sync.attempts.first.transaction);
    expect(await kept(container), isEmpty);
  });

  test('items survive the app being closed', () async {
    final store = MemorySecureStore();
    final first = await start(FakeDraftSync([], [_offline]), store: store);
    await first.read(transactionOutboxProvider).record(_expense(700));
    first.dispose();

    final sync = FakeDraftSync();
    final second = await start(sync, store: store);
    expect(await second.read(transactionOutboxProvider).flush(), 1);
    expect(sync.accepted.single['amount'], 700);
  });

  test('a known lost connection queues without trying', () async {
    final sync = FakeDraftSync();
    final container = await start(sync);
    container.read(connectionProvider.notifier).offline();
    await Future<void>.delayed(Duration.zero);

    expect(
      await container.read(transactionOutboxProvider).record(_expense(1)),
      RecordResult.queued,
    );
    expect(sync.attempts, isEmpty);
  });

  test('sends oldest first and stops at the first lost connection', () async {
    final sync = FakeDraftSync([], [_offline, _offline, null, _offline]);
    final container = await start(sync);
    final outbox = container.read(transactionOutboxProvider);
    await outbox.record(_expense(1));
    await outbox.record(_expense(2));

    expect(await outbox.flush(), 1);
    expect(sync.accepted.single['amount'], 1);
    expect((await kept(container)).single.transaction['amount'], 2);
  });

  test('a refused item waits for the user and the rest go on', () async {
    final sync = FakeDraftSync([], [_offline, _offline, _refused, null]);
    final container = await start(sync);
    final outbox = container.read(transactionOutboxProvider);
    await outbox.record(_expense(1));
    await outbox.record(_expense(2));
    await outbox.flush();

    final left = (await kept(container)).single;
    expect(left.status, DraftStatus.rejected);
    expect(left.errorReason, 'ARCHIVED');
    expect(sync.accepted.single['amount'], 2);

    expect(await outbox.flush(), 0);
    expect(sync.attempts, hasLength(4));
  });

  test('a refusal while recording goes to the form and is not kept', () async {
    final container = await start(FakeDraftSync([], [_refused]));

    await expectLater(
      container.read(transactionOutboxProvider).record(_expense(1)),
      throwsA(
        isA<ApiException>().having(
          (error) => error.details['reason'],
          'reason',
          'ARCHIVED',
        ),
      ),
    );
    expect(await kept(container), isEmpty);
  });

  test('fixing an item replaces it under a new id', () async {
    final sync = FakeDraftSync([], [_offline, _refused, _refused, null]);
    final container = await start(sync);
    final outbox = container.read(transactionOutboxProvider);
    await outbox.record(_expense(1));
    await outbox.flush();
    final refused = (await kept(container)).single;

    await expectLater(
      outbox.record(_expense(2), replaces: refused),
      throwsA(isA<ApiException>()),
    );
    expect((await kept(container)).single.id, refused.id);

    await outbox.record(_expense(3), replaces: refused);
    expect(await kept(container), isEmpty);
    expect(sync.attempts.last.id, isNot(refused.id));
    expect(sync.accepted.single['amount'], 3);
  });

  test('items of older versions never upload by themselves', () async {
    final store = MemorySecureStore();
    store.values['naseh.transactionDrafts.user-1'] = jsonEncode([
      {'id': 'old', 'transaction': _expense(5), 'summary': 'Expense'},
    ]);
    final sync = FakeDraftSync();
    final container = await start(sync, store: store);
    final outbox = container.read(transactionOutboxProvider);

    expect(await outbox.flush(), 0);
    expect(sync.attempts, isEmpty);
    final old = (await kept(container)).single;
    expect(old.status, DraftStatus.review);

    await outbox.retry(old);
    expect(sync.attempts.single.id, 'old');
    expect(await kept(container), isEmpty);
  });

  test('stops when the user signs out in the middle', () async {
    final sync = _SigningOutSync();
    final store = MemorySecureStore();
    store.values['naseh.transactionDrafts.user-1'] = jsonEncode([
      for (final amount in [1, 2])
        {
          'id': 'item-$amount',
          'transaction': _expense(amount),
          'status': 'waiting',
          'createdAt': '2026-12-19T10:00:00.000Z',
        },
    ]);
    final container = await start(sync, store: store);
    sync.signOut =
        (container.read(sessionProvider.notifier) as FixedSession).signOutNow;

    await container.read(transactionOutboxProvider).flush();
    expect(sync.attempts, hasLength(1));
    expect((await kept(container)).single.id, 'item-2');
  });

  testWidgets('the runner retries on a slowing timer until it arrives', (
    tester,
  ) async {
    final sync = FakeDraftSync([], [
      for (var i = 0; i < 4; i++) const ApiException(500, 'INTERNAL'),
    ]);
    final container = await start(sync);
    final uploads = <int>[];
    final runner = container.read(outboxRunnerProvider)
      ..onUploaded = uploads.add
      ..start();
    await container.read(transactionOutboxProvider).record(_expense(1));
    expect(sync.attempts, hasLength(1));

    await tester.pump(const Duration(seconds: 15));
    expect(sync.attempts, hasLength(2));
    await tester.pump(const Duration(seconds: 29));
    expect(sync.attempts, hasLength(2));
    await tester.pump(const Duration(seconds: 1));
    expect(sync.attempts, hasLength(3));
    await tester.pump(const Duration(seconds: 60));
    expect(sync.attempts, hasLength(4));
    await tester.pump(const Duration(seconds: 60));
    expect(uploads, [1]);

    await tester.pump(const Duration(minutes: 5));
    expect(sync.attempts, hasLength(5));
    runner.stop();
  });

  testWidgets('uploads the moment the connection returns', (tester) async {
    final sync = FakeDraftSync();
    final container = await start(sync);
    final connection = container.read(connectionProvider.notifier)..offline();
    await tester.pump();
    final runner = container.read(outboxRunnerProvider)..start();
    await tester.pump();
    await container.read(transactionOutboxProvider).record(_expense(9));
    expect(sync.accepted, isEmpty);

    connection.online();
    for (var turn = 0; turn < 4; turn++) {
      await tester.pump(const Duration(milliseconds: 1));
    }
    expect(sync.accepted.single['amount'], 9);
    runner.stop();
  });

  testWidgets('asks the server while offline, and not once stopped', (
    tester,
  ) async {
    final api = _PingApi();
    final container = await start(FakeDraftSync(), api: api);
    container.read(connectionProvider.notifier).offline();
    await tester.pump();
    final runner = container.read(outboxRunnerProvider)..start();
    await tester.pump();
    await tester.pump(const Duration(seconds: 15));
    expect(api.pings, 2);

    runner.stop();
    await tester.pump(const Duration(minutes: 5));
    expect(api.pings, 2);
  });
}
