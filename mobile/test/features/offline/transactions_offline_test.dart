import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/features/finance/data/finance_models.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/finance/data/transaction_filter.dart';
import 'package:naseh/features/offline/presentation/pending_tile.dart';
import 'package:naseh/features/transactions/presentation/transactions_screen.dart';

import '../../finance_fixtures.dart';
import '../../helpers.dart';
import '../../outbox_fixtures.dart';

class _Unreachable extends FakeFinance {
  @override
  Future<TransactionPage> transactions(
    TransactionFilter filter, {
    int page = 1,
  }) async => throw const ApiException.network();
}

void main() {
  testWidgets('what waits to upload shows even when the list cannot load', (
    tester,
  ) async {
    usePhoneScreen(tester);
    final store = MemorySecureStore();
    store.values['naseh.transactionDrafts.user-1'] = jsonEncode([
      {
        'id': 'a',
        'status': 'waiting',
        'attempts': 0,
        'createdAt': '2026-12-19T10:00:00.000Z',
        'transaction': {
          'type': 'EXPENSE',
          'amount': 4550,
          'accountId': 'acc-1',
          'categoryId': 'cat-food',
          'occurredAt': '2026-12-19T10:00:00.000Z',
        },
      },
    ]);
    final sync = FakeDraftSync([], [
      for (var i = 0; i < 20; i++) const ApiException.network(),
    ]);
    await tester.pumpWidget(
      testApp(
        const TransactionsScreen(),
        overrides: [
          financeRepositoryProvider.overrideWithValue(_Unreachable()),
          ...outboxOverrides(sync: sync, store: store),
        ],
      ),
    );
    await restoreSession(tester);
    await tester.pumpAndSettle();

    expect(find.byType(PendingTile), findsOneWidget);
    expect(find.text('جرّب تاني'), findsOneWidget);
  });
}
