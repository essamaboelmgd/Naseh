import 'package:naseh/core/format/format.dart';
import 'package:naseh/core/widgets/naseh_select_field.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/icons/lucide_icon.dart';
import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/features/daily_review/data/daily_review_repository.dart';
import 'package:naseh/features/daily_review/presentation/daily_review_screen.dart';
import 'package:naseh/features/finance/application/finance_actions.dart';
import 'package:naseh/features/finance/application/finance_providers.dart';
import 'package:naseh/features/finance/data/finance_models.dart';
import 'package:naseh/features/finance/presentation/finance_widgets.dart';
import 'package:naseh/features/offline/application/transaction_outbox.dart';
import 'package:naseh/features/offline/data/transaction_drafts.dart';
import 'package:naseh/features/notifications/data/notifications_repository.dart';
import 'package:naseh/features/notifications/presentation/notifications_screen.dart';

import '../../helpers.dart';
import 'phase10_fixture.dart';

DateTime _clock() => DateTime(2026, 12, 18, 12);

class _FinanceActions extends Fake implements FinanceActions {
  Json? body;

  @override
  Future<RecordResult> recordTransaction(
    Json body, {
    TransactionDraft? replaces,
  }) async {
    this.body = body;
    return RecordResult.sent;
  }
}

class _MixedReview extends Fake implements DailyReviewRepository {
  @override
  Future<DailyReview> load() async => DailyReview(
    date: DateTime(2026, 12, 29),
    streak: 1,
    days: const [],
    reviewed: false,
    transactions: const [
      ReviewTransaction(
        id: 't1',
        title: null,
        type: 'TRANSFER',
        amount: 5000,
        currency: 'EGP',
        accountName: 'نقدي',
        toAccountName: 'CIB',
      ),
      ReviewTransaction(
        id: 't2',
        title: 'أوبر',
        type: 'EXPENSE',
        amount: 7788,
        currency: 'EGP',
        accountName: 'نقدي',
        categoryName: 'مواصلات',
        categoryIcon: 'car',
        categoryTone: 'amber',
      ),
    ],
  );
}

void main() {
  test('repositories use the phase 10 endpoints and parse responses', () async {
    final api = Phase10Api();
    final review = DailyReviewRepository(api);
    final notifications = NotificationsRepository(api);
    expect((await review.load()).transactions.first.amount, 18500);
    expect((await review.complete()).reviewed, isTrue);
    expect((await notifications.load()).unreadCount, 2);
    expect((await notifications.read('n1')).read, isTrue);
    expect(await notifications.readAll(), 0);
    expect(api.calls, [
      'GET /daily-review',
      'POST /daily-review/complete',
      'GET /notifications',
      'PATCH /notifications/n1/read',
      'POST /notifications/read-all',
    ]);
  });

  test('review transactions tolerate missing category and account names', () {
    final item = ReviewTransaction.fromJson({
      'id': 't1',
      'title': null,
      'type': 'TRANSFER',
      'amount': 100,
      'currency': 'EGP',
      'categoryName': null,
    });
    expect(item.categoryName, isNull);
    expect(item.accountName, isNull);
  });

  testWidgets('review completes once and shows the returned state', (
    tester,
  ) async {
    final api = Phase10Api();
    await tester.pumpWidget(
      testApp(
        const DailyReviewScreen(),
        overrides: [
          dailyReviewRepositoryProvider.overrideWithValue(
            DailyReviewRepository(api),
          ),
        ],
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('طلبات'), findsOneWidget);
    expect(find.text(joinDetails(['أكل', 'إنستاباي'])), findsOneWidget);
    expect(find.text(joinDetails(['مواصلات', 'نقدي'])), findsOneWidget);
    await tester.tap(find.text('تمام، خلّصت المراجعة'));
    await tester.pumpAndSettle();
    expect(find.text('تمت المراجعة'), findsOneWidget);
    expect(api.calls.where((call) => call.startsWith('POST')), hasLength(1));
  });

  testWidgets('a row shows its category icon and where a transfer went', (
    tester,
  ) async {
    await tester.pumpWidget(
      testApp(
        const DailyReviewScreen(),
        overrides: [
          dailyReviewRepositoryProvider.overrideWithValue(_MixedReview()),
        ],
      ),
    );
    await tester.pumpAndSettle();

    final badges = tester
        .widgetList<IconBadge>(find.byType(IconBadge))
        .map((badge) => badge.icon);
    expect(badges, containsAllInOrder([Lucide.swap, Lucide.car]));
    expect(find.text('تحويل لـCIB'), findsOneWidget);
  });

  testWidgets('notifications group by day and mark one or all read', (
    tester,
  ) async {
    final api = Phase10Api();
    await tester.pumpWidget(
      testApp(
        const NotificationsScreen(clock: _clock),
        overrides: [
          notificationsRepositoryProvider.overrideWithValue(
            NotificationsRepository(api),
          ),
        ],
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('النهارده'), findsOneWidget);
    expect(find.text('امبارح'), findsOneWidget);
    await tester.tap(find.text('المواصلات عدّت الميزانية'));
    await tester.pumpAndSettle();
    expect(api.calls, contains('PATCH /notifications/n1/read'));
    await tester.tap(find.byTooltip('إعدادات الإشعارات'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('تحديد الكل كمقروء'));
    await tester.pumpAndSettle();
    expect(api.calls, contains('POST /notifications/read-all'));
    expect(find.text('تحديد الكل كمقروء'), findsNothing);
  });

  testWidgets('a suggested expense saves its selected details', (tester) async {
    final api = Phase10Api();
    final actions = _FinanceActions();
    final account = Account.fromJson({
      'id': 'a1',
      'name': 'نقدي',
      'kind': 'CASH',
      'currency': 'EGP',
      'balance': 100000,
      'openingBalance': 100000,
      'excludeFromTotal': false,
      'archived': false,
    });
    const category = Category(
      ref: CategoryRef(id: 'c1', name: 'أكل', icon: 'food', tone: 'orange'),
      kind: CategoryKind.expense,
      parentId: null,
      archived: false,
    );
    await tester.pumpWidget(
      testApp(
        const DailyReviewScreen(),
        overrides: [
          dailyReviewRepositoryProvider.overrideWithValue(
            DailyReviewRepository(api),
          ),
          accountsProvider.overrideWith(
            (ref) async => AccountList(
              accounts: [account],
              summary: const AccountsSummary(
                currency: 'EGP',
                total: 0,
                changeThisPeriod: 0,
                byKind: [],
                otherCurrencies: [],
              ),
            ),
          ),
          categoriesProvider.overrideWith((ref) async => [category]),
          financeActionsProvider.overrideWithValue(actions),
        ],
      ),
    );
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('قهوة'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('قهوة'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), '65');
    await tester.tap(find.byType(NasehSelectField<String>).first);
    await tester.pumpAndSettle();
    await tester.tap(find.text('نقدي').last);
    await tester.pumpAndSettle();
    await tester.tap(find.byType(NasehSelectField<String>).last);
    await tester.pumpAndSettle();
    await tester.tap(find.text('أكل').last);
    await tester.pumpAndSettle();
    await tester.tap(find.text('سجّل المصروف'));
    await tester.pumpAndSettle();
    expect(actions.body, containsPair('title', 'قهوة'));
    expect(actions.body, containsPair('amount', 6500));
    expect(actions.body, containsPair('accountId', 'a1'));
    expect(actions.body, containsPair('categoryId', 'c1'));
  });

  testWidgets('failed loads can be retried', (tester) async {
    final api = Phase10Api()..fail = true;
    await tester.pumpWidget(
      testApp(
        const NotificationsScreen(clock: _clock),
        overrides: [
          notificationsRepositoryProvider.overrideWithValue(
            NotificationsRepository(api),
          ),
        ],
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text(errorMessage(StateError('offline'))), findsOneWidget);
    api.fail = false;
    await tester.tap(find.text('جرّب تاني'));
    await tester.pumpAndSettle();
    expect(find.text('النهارده'), findsOneWidget);
  });
}
