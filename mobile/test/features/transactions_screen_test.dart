import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/features/finance/application/finance_providers.dart';
import 'package:naseh/features/finance/data/finance_models.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/finance/data/transaction_filter.dart';
import 'package:naseh/features/transactions/application/group_by_day.dart';
import 'package:naseh/features/transactions/presentation/transaction_tile.dart';
import 'package:naseh/features/transactions/presentation/transactions_screen.dart';

import '../finance_fixtures.dart';
import '../helpers.dart';

Transaction at(DateTime moment, {String id = 'x'}) =>
    Transaction.fromJson(transactionJson(id: id, occurredAt: moment));

void main() {
  group('groupByDay', () {
    test('starts a new group when the local day changes', () {
      final groups = groupByDay([
        at(today(14, 0), id: 'a'),
        at(today(9, 0), id: 'b'),
        at(today(23, 0, daysAgo: 1), id: 'c'),
        at(today(8, 0, daysAgo: 3), id: 'd'),
      ]);
      expect(groups.map((g) => g.items.length), [2, 1, 1]);
      expect(groups.first.items.map((t) => t.id), ['a', 'b']);
    });

    test('labels today, yesterday, then the weekday and date', () {
      final now = DateTime(2026, 12, 14, 12);
      expect(
        dayLabel(DateTime(2026, 12, 14), now: now),
        'النهارده · الاثنين 14 ديسمبر',
      );
      expect(dayLabel(DateTime(2026, 12, 13), now: now), 'أمس');
      expect(dayLabel(DateTime(2026, 12, 10), now: now), 'الخميس 10 ديسمبر');
    });
  });

  group('screen', () {
    testWidgets('lists transactions under their day headers', (tester) async {
      usePhoneScreen(tester);
      await tester.pumpWidget(
        testApp(
          const TransactionsScreen(),
          overrides: [
            financeRepositoryProvider.overrideWithValue(FakeFinance()),
          ],
        ),
      );
      await tester.pumpAndSettle();

      expect(find.textContaining('النهارده'), findsOneWidget);
      expect(find.text('أمس'), findsOneWidget);
      expect(find.text('− 275 ج.م'), findsOneWidget);
      expect(find.text('+ 15,000 ج.م'), findsOneWidget);
      expect(find.byType(TransactionTile), findsNWidgets(3));
      expect(find.text('طلبات'), findsOneWidget);
      expect(find.text('أوبر'), findsOneWidget);
    });

    testWidgets('shows the free-plan banner when history is hidden', (
      tester,
    ) async {
      usePhoneScreen(tester);
      final fake = _LimitedFinance();
      await tester.pumpWidget(
        testApp(
          const TransactionsScreen(),
          overrides: [financeRepositoryProvider.overrideWithValue(fake)],
        ),
      );
      await tester.pumpAndSettle();

      expect(find.textContaining('فيه 12 عملية أقدم من'), findsOneWidget);
      expect(find.text('اعرض كل التاريخ'), findsOneWidget);
    });

    testWidgets('says so when there is nothing to show', (tester) async {
      usePhoneScreen(tester);
      await tester.pumpWidget(
        testApp(
          const TransactionsScreen(),
          overrides: [
            financeRepositoryProvider.overrideWithValue(
              FakeFinance(transactions: const []),
            ),
          ],
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('لسه مسجلتش ولا عملية'), findsOneWidget);
    });
  });

  test('loads the next page and appends it', () async {
    final rows = [
      for (var i = 0; i < 5; i++)
        transactionJson(id: 'tx-$i', occurredAt: today(12, i)),
    ];
    final fake = FakeFinance(transactions: rows, pageSize: 2);
    final container = ProviderContainer(
      overrides: [financeRepositoryProvider.overrideWithValue(fake)],
    );
    addTearDown(container.dispose);

    const filter = TransactionFilter();
    final subscription = container.listen(
      transactionsProvider(filter),
      (_, _) {},
    );
    addTearDown(subscription.close);

    final first = await container.read(transactionsProvider(filter).future);
    expect(first.items, hasLength(2));
    expect(first.hasMore, isTrue);

    final notifier = container.read(transactionsProvider(filter).notifier);
    await notifier.loadMore();
    await notifier.loadMore();
    await notifier.loadMore();

    final all = container.read(transactionsProvider(filter)).requireValue;
    expect(all.items.map((t) => t.id), [for (var i = 0; i < 5; i++) 'tx-$i']);
    expect(all.hasMore, isFalse);
    expect(fake.pagesRequested, [1, 2, 3]);
  });
}

class _LimitedFinance extends FakeFinance {
  @override
  Future<TransactionPage> transactions(
    TransactionFilter filter, {
    int page = 1,
  }) async {
    final json = transactionPageJson(transactionData)
      ..['history'] = {
        'limitedFrom': '2026-09-15T00:00:00.000Z',
        'hiddenCount': 12,
      };
    return TransactionPage.fromJson(json);
  }
}
