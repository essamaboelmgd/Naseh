import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/core/network/connection_state.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/offline/presentation/outbox_strip.dart';
import 'package:naseh/features/offline/presentation/pending_screen.dart';
import 'package:naseh/features/record/presentation/record_sheet.dart';

import '../../finance_fixtures.dart';
import '../../helpers.dart';
import '../../outbox_fixtures.dart';

Map<String, Object?> _item(
  String id, {
  String status = 'waiting',
  int amount = 4550,
  int attempts = 0,
  String? reason,
  String? title,
}) => {
  'id': id,
  'status': status,
  'attempts': attempts,
  'errorCode': reason == null ? null : 'VALIDATION_FAILED',
  'errorReason': reason,
  'createdAt': '2026-12-19T10:00:00.000Z',
  'transaction': {
    'type': 'EXPENSE',
    'amount': amount,
    'accountId': 'acc-1',
    'categoryId': 'cat-food',
    'title': title,
    'occurredAt': '2026-12-19T10:00:00.000Z',
  },
};

void main() {
  late MemorySecureStore store;
  late FakeDraftSync sync;

  Future<ProviderContainer> show(
    WidgetTester tester,
    Widget child, {
    List<Map<String, Object?>> items = const [],
    List<ApiException?> answers = const [],
  }) async {
    usePhoneScreen(tester);
    store = MemorySecureStore();
    sync = FakeDraftSync([], [...answers]);
    if (items.isNotEmpty) {
      store.values['naseh.transactionDrafts.user-1'] = jsonEncode(items);
    }
    await tester.pumpWidget(
      testApp(
        child,
        overrides: [
          financeRepositoryProvider.overrideWithValue(FakeFinance()),
          ...outboxOverrides(sync: sync, store: store),
        ],
      ),
    );
    await restoreSession(tester);
    await tester.pumpAndSettle();
    return ProviderScope.containerOf(tester.element(find.byWidget(child)));
  }

  testWidgets('an empty screen explains what waits here', (tester) async {
    await show(tester, const PendingScreen());
    expect(find.text('كل عملياتك اترفعت'), findsOneWidget);
  });

  testWidgets('a waiting item is named and can be uploaded now', (
    tester,
  ) async {
    await show(tester, const PendingScreen(), items: [_item('a')]);
    expect(find.text('أكل وشرب'), findsOneWidget);
    expect(find.textContaining('حساب المرتب'), findsOneWidget);

    await tester.tap(find.text('ارفع دلوقتي'));
    await tester.pumpAndSettle();
    expect(sync.accepted, hasLength(1));
    expect(find.text('كل عملياتك اترفعت'), findsOneWidget);
  });

  testWidgets('deleting an item that was tried warns it may have arrived', (
    tester,
  ) async {
    await show(tester, const PendingScreen(), items: [_item('a', attempts: 1)]);
    await tester.tap(find.byTooltip('امسح'));
    await tester.pumpAndSettle();
    expect(find.textContaining('لو كانت وصلت'), findsOneWidget);

    await tester.tap(find.text('إلغاء'));
    await tester.pumpAndSettle();
    expect(find.text('أكل وشرب'), findsOneWidget);

    await tester.tap(find.byTooltip('امسح'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('امسح'));
    await tester.pumpAndSettle();
    expect(store.values, isEmpty);
    expect(sync.attempts, isEmpty);
  });

  testWidgets('a refused item shows why, and editing sends the fixed one', (
    tester,
  ) async {
    await show(
      tester,
      const PendingScreen(),
      items: [_item('a', status: 'rejected', reason: 'ARCHIVED')],
    );
    expect(find.text('الحساب أو الفئة دي مؤرشفة.'), findsOneWidget);

    await tester.tap(find.text('عدّل'));
    await tester.pumpAndSettle();
    expect(find.byType(RecordSheet), findsOneWidget);
    expect(find.widgetWithText(TextField, '45.5'), findsOneWidget);
    await tester.enterText(find.byType(TextField).first, '46');
    await tester.pump();
    await tester.tap(find.textContaining('سجّل').last);
    await tester.pumpAndSettle();

    expect(sync.accepted.single['amount'], 4600);
    expect(sync.accepted.single['categoryId'], 'cat-food');
    expect(sync.attempts.single.id, isNot('a'));
    expect(find.text('كل عملياتك اترفعت'), findsOneWidget);
  });

  testWidgets('the strip is silent when online with nothing waiting', (
    tester,
  ) async {
    await show(tester, const Scaffold(body: OutboxStrip()));
    expect(find.byType(Text), findsNothing);
  });

  testWidgets('the strip fits a narrow phone with large text', (tester) async {
    final container = await show(
      tester,
      const Scaffold(body: OutboxStrip()),
      items: [
        _item('a'),
        _item('b'),
        _item('c', status: 'rejected', reason: 'ARCHIVED'),
      ],
    );
    tester.view.physicalSize = const Size(320, 640) * 2;
    tester.platformDispatcher.textScaleFactorTestValue = 1.5;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    container
        .read(connectionProvider.notifier)
        .showCached(DateTime(2026, 12, 1, 14, 5));
    await tester.pumpAndSettle();

    expect(tester.takeException(), isNull);
    expect(find.textContaining('مفيش نت. الأرقام من 1 ديسمبر'), findsOneWidget);
    expect(find.textContaining('عمليتين في انتظار الرفع'), findsOneWidget);
    expect(find.text('عملية محتاجة مراجعتك'), findsOneWidget);
  });
}
