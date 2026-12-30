import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/finance/data/wealth_models.dart';
import 'package:naseh/features/finance/data/wealth_repository.dart';
import 'package:naseh/features/wealth/presentation/holding_sheet.dart';

import '../../correction_fixtures.dart';
import '../../finance_fixtures.dart';
import '../../helpers.dart';
import '../../wealth_fixtures.dart';

Json _trade({bool? editable, int amount = 100000, String? accountId}) => {
  'id': 't1',
  'type': 'BUY',
  'accountId': accountId,
  'quantity': '10',
  'amount': amount,
  'unitPrice': amount ~/ 10,
  'realizedProfit': null,
  'occurredAt': '2026-12-01T10:00:00.000Z',
  'editable': ?editable,
};

class _Wealth extends FakeWealth {
  _Wealth(this.editable, {this.amount = 100000, this.accountId});

  final int amount;
  final String? accountId;

  final bool editable;
  final api = RecordingApi();

  @override
  Future<HoldingDetail> holdingDetail(String id) async =>
      HoldingDetail.fromJson({
        'holding': comi,
        'trades': [
          _trade(editable: editable, amount: amount, accountId: accountId),
        ],
      });

  @override
  Future<void> updateTrade(String id, String tradeId, Json body) =>
      WealthRepository(api).updateTrade(id, tradeId, body);

  @override
  Future<void> deleteTrade(String id, String tradeId) =>
      WealthRepository(api).deleteTrade(id, tradeId);

  @override
  Future<void> deleteHolding(String id) =>
      WealthRepository(api).deleteHolding(id);
}

void main() {
  late _Wealth fake;
  final pencil = find.byWidgetPredicate(
    (w) => w is IconButton && (w.tooltip ?? '').startsWith('عدّل شراء'),
  );
  final bin = find.byWidgetPredicate(
    (w) => w is IconButton && (w.tooltip ?? '').startsWith('امسح شراء'),
  );

  Future<void> show(
    WidgetTester tester, {
    bool editable = true,
    int amount = 100000,
    String? accountId,
  }) async {
    usePhoneScreen(tester);
    fake = _Wealth(editable, amount: amount, accountId: accountId);
    await tester.pumpWidget(
      testApp(
        // Opened the way the app opens it, so a snack bar would be hidden.
        Builder(
          builder: (context) => Scaffold(
            body: TextButton(
              onPressed: () => showHoldingSheet(context, comi['id']! as String),
              child: const Text('افتح'),
            ),
          ),
        ),
        overrides: [
          meProvider.overrideWithValue(testMe()),
          financeRepositoryProvider.overrideWithValue(FakeFinance()),
          wealthRepositoryProvider.overrideWithValue(fake),
        ],
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('افتح'));
    await tester.pumpAndSettle();
  }

  Future<void> save(WidgetTester tester) async {
    await tester.tap(find.text('احفظ التعديل'));
    await tester.pumpAndSettle();
  }

  Future<void> tap(WidgetTester tester, Finder finder) async {
    await tester.scrollUntilVisible(
      finder,
      200,
      scrollable: find.byType(Scrollable).last,
    );
    await tester.pumpAndSettle();
    await tester.tap(finder);
    await tester.pumpAndSettle();
  }

  test('a trade saved by an older version cannot be changed', () {
    final trade = Trade.fromJson(_trade());
    expect(trade.editable, isFalse);
    expect(trade.accountId, isNull);
  });

  testWidgets('a trade the server locks has no controls', (tester) async {
    await show(tester, editable: false);
    expect(pencil, findsNothing);
    expect(bin, findsNothing);
  });

  testWidgets('editing sends only the changed quantity', (tester) async {
    await show(tester);
    await tap(tester, pencil);
    await tester.enterText(find.byType(TextField).first, '7');
    await tester.tap(find.text('احفظ التعديل'));
    await tester.pumpAndSettle();

    final (method, path, body) = fake.api.writes.single;
    expect((method, path), ('PATCH', '/holdings/${comi['id']}/trades/t1'));
    expect(body, {'quantity': '7'});
  });

  Object? sent() => fake.api.writes.single.$3;

  testWidgets('per unit, a new quantity carries the price with it', (
    tester,
  ) async {
    await show(tester);
    await tap(tester, pencil);
    await tester.tap(find.text('سعر الوحدة'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).first, '7');
    await save(tester);

    expect(sent(), {'quantity': '7', 'unitPrice': 10000});
  });

  testWidgets('switching how the price is given keeps what was typed', (
    tester,
  ) async {
    await show(tester);
    await tap(tester, pencil);
    await tester.enterText(find.byType(TextField).at(1), '250');
    await tester.tap(find.text('سعر الوحدة'));
    await tester.pumpAndSettle();
    await save(tester);

    expect(sent(), {'unitPrice': 25000});
  });

  testWidgets('a gift is corrected without giving it a price', (tester) async {
    await show(tester, amount: 0);
    await tap(tester, pencil);
    await tester.enterText(find.byType(TextField).first, '7');
    await save(tester);

    expect(sent(), {'quantity': '7'});
  });

  testWidgets('a gift given by unit still sends no price', (tester) async {
    await show(tester, amount: 0);
    await tap(tester, pencil);
    await tester.tap(find.text('سعر الوحدة'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).first, '7');
    await save(tester);

    expect(sent(), {'quantity': '7'});
  });

  testWidgets('an account archived since stays chosen', (tester) async {
    await show(tester, accountId: 'gone');
    await tap(tester, pencil);

    expect(find.text('حساب مؤرشف'), findsOneWidget);
  });

  testWidgets('a refusal over the plan offers the plans inside the sheet', (
    tester,
  ) async {
    await show(tester);
    fake.api.refuse = const ApiException(403, 'PLAN_LIMIT_REACHED');
    await tap(tester, find.text('مسح'));
    await tester.tap(find.text('امسح'));
    await tester.pumpAndSettle();

    expect(find.byType(SnackBar), findsNothing);
    expect(
      find.text(const ApiException(403, 'PLAN_LIMIT_REACHED').message),
      findsOneWidget,
    );
    expect(find.text('الباقات'), findsOneWidget);
  });

  testWidgets('a refused edit says why', (tester) async {
    await show(tester);
    await tap(tester, pencil);
    fake.api.refuse = refusal('HISTORY_CORRECTED');
    await tester.enterText(find.byType(TextField).first, '7');
    await tester.tap(find.text('احفظ التعديل'));
    await tester.pumpAndSettle();

    expect(find.textContaining('اتعدّلت بإيدك'), findsOneWidget);
  });

  testWidgets('deleting asks first and can be cancelled', (tester) async {
    await show(tester);
    await tap(tester, bin);
    expect(find.textContaining('متوسط التكلفة ورصيد'), findsOneWidget);
    await tester.tap(find.text('إلغاء'));
    await tester.pumpAndSettle();
    expect(fake.api.writes, isEmpty);

    await tap(tester, bin);
    await tester.tap(find.text('امسح'));
    await tester.pumpAndSettle();
    expect(fake.api.writes.single, (
      'DELETE',
      '/holdings/${comi['id']}/trades/t1',
      null,
    ));
  });

  testWidgets('a refused delete says why', (tester) async {
    await show(tester);
    fake.api.refuse = refusal('EXCEEDS_HELD');
    await tap(tester, bin);
    await tester.tap(find.text('امسح'));
    await tester.pumpAndSettle();

    expect(find.textContaining('بيع أكبر من اللي كان معاك'), findsOneWidget);
  });

  testWidgets('the row, the form and the question fit large text', (
    tester,
  ) async {
    useLargeText(tester);
    await show(tester);
    await tap(tester, bin);
    await tester.tap(find.text('إلغاء'));
    await tester.pumpAndSettle();
    await tap(tester, pencil);

    expect(tester.takeException(), isNull);
  });
}
