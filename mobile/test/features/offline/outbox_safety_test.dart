import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/offline/application/transaction_outbox.dart';
import 'package:naseh/features/offline/data/transaction_drafts.dart';

import '../../helpers.dart';
import '../../outbox_fixtures.dart';

const _key = 'naseh.transactionDrafts.user-1';
const _refused = ApiException(400, 'VALIDATION_FAILED', {'reason': 'ARCHIVED'});

Json _expense(int amount) => {
  'type': 'EXPENSE',
  'amount': amount,
  'accountId': 'acc-1',
  'categoryId': 'cat-food',
  'occurredAt': '2026-12-19T10:00:00.000Z',
};

class _FullStore extends MemorySecureStore {
  @override
  Future<void> write(String key, String value) =>
      throw PlatformException(code: 'full');
}

/// Saves the first write, then fails until [works] is set again.
class _BreakingStore extends MemorySecureStore {
  bool works = true;
  int writes = 0;

  @override
  Future<void> write(String key, String value) {
    if (writes++ > 0 && !works) throw PlatformException(code: 'full');
    return super.write(key, value);
  }
}

Matcher _fails(String code) =>
    throwsA(isA<ApiException>().having((e) => e.code, 'code', code));

void main() {
  Future<ProviderContainer> start(
    FakeDraftSync sync,
    MemorySecureStore store,
  ) async {
    final container = ProviderContainer(
      overrides: outboxOverrides(sync: sync, store: store),
    );
    addTearDown(container.dispose);
    await container.read(sessionProvider.future);
    return container;
  }

  void silenceReports(List<FlutterErrorDetails> reports) {
    final before = FlutterError.onError;
    FlutterError.onError = reports.add;
    addTearDown(() => FlutterError.onError = before);
  }

  test('a damaged list does not block a new transaction', () async {
    final reports = <FlutterErrorDetails>[];
    silenceReports(reports);
    final store = MemorySecureStore()..values[_key] = '[{"id": "cut';
    final sync = FakeDraftSync();
    final container = await start(sync, store);

    final result = await container
        .read(transactionOutboxProvider)
        .record(_expense(900));

    expect(result, RecordResult.sent);
    expect(sync.accepted.single['amount'], 900);
    expect(store.values['$_key.damaged'], '[{"id": "cut');
    expect(reports, hasLength(1));
  });

  test('one damaged entry leaves the readable ones waiting', () async {
    silenceReports([]);
    final store = MemorySecureStore();
    final drafts = TransactionDraftStore(store);
    await drafts.add('user-1', _expense(500));
    store.values[_key] = store.values[_key]!.replaceFirst('[', '[{"id":5},');

    final left = await drafts.list('user-1');

    expect(left.single.transaction['amount'], 500);
    expect(await drafts.list('user-1'), hasLength(1));
  });

  test('a phone that refuses to save gives a clear error', () async {
    final container = await start(FakeDraftSync(), _FullStore());

    await expectLater(
      container.read(transactionOutboxProvider).record(_expense(900)),
      _fails('PHONE_STORAGE'),
    );
  });

  test(
    'editing an item that was already sent never records it twice',
    () async {
      final sync = FakeDraftSync([], [_refused, null]);
      final container = await start(sync, MemorySecureStore());
      final outbox = container.read(transactionOutboxProvider);
      final drafts = container.read(transactionDraftStoreProvider);
      final saved = await drafts.add('user-1', _expense(700));
      await outbox.flush();
      final rejected = (await drafts.list('user-1')).single;
      expect(rejected.id, saved.id);

      await outbox.retry(rejected);

      await expectLater(
        outbox.record(_expense(800), replaces: rejected),
        _fails('DRAFT_UNAVAILABLE'),
      );
      expect(sync.accepted, hasLength(1));
    },
  );

  test('a storage failure after saving keeps the item for later', () async {
    final store = _BreakingStore()..works = false;
    final sync = FakeDraftSync();
    final container = await start(sync, store);
    final outbox = container.read(transactionOutboxProvider);

    expect(await outbox.record(_expense(900)), RecordResult.queued);
    expect(sync.accepted, isEmpty);

    store.works = true;
    expect(await outbox.flush(), 1);
    expect(sync.accepted.single['amount'], 900);
  });
}
