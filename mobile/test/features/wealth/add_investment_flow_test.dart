import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/core/format/format.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/finance/data/wealth_repository.dart';
import 'package:naseh/features/wealth/presentation/add_asset_sheet.dart';
import 'package:naseh/features/wealth/presentation/holding_sheet.dart';

import '../../finance_fixtures.dart';
import '../../helpers.dart';
import '../../wealth_fixtures.dart';

void main() {
  late FakeWealth wealth;

  Future<void> open(
    WidgetTester tester,
    Future<void> Function(BuildContext context) action, {
    FakeWealth? fake,
  }) async {
    tester.view
      ..physicalSize = const Size(390, 1800) * 2
      ..devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    wealth = fake ?? FakeWealth(types: investmentCatalogue);
    await tester.pumpWidget(
      testApp(
        Builder(
          builder: (context) => Scaffold(
            body: TextButton(
              onPressed: () => action(context),
              child: const SizedBox.expand(),
            ),
          ),
        ),
        overrides: [
          meProvider.overrideWithValue(testMe()),
          financeRepositoryProvider.overrideWithValue(FakeFinance()),
          wealthRepositoryProvider.overrideWithValue(wealth),
        ],
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.byType(TextButton));
    await tester.pumpAndSettle();
  }

  Finder fieldFor(String label) => find
      .descendant(
        of: find
            .ancestor(of: find.text(label), matching: find.byType(Column))
            .first,
        matching: find.byType(TextField),
      )
      .first;

  Finder typed(String text) => find.byWidgetPredicate(
    (widget) => widget is TextField && widget.controller?.text == text,
  );

  Future<void> tapText(WidgetTester tester, String text) async {
    await tester.tap(find.text(text).last);
    await tester.pumpAndSettle();
  }

  testWidgets('step one groups the catalogue by kind, active types only', (
    tester,
  ) async {
    await open(tester, (context) => showAddAssetSheet(context));

    expect(find.text('منتجات بعائد من المنصات'), findsOneWidget);
    expect(find.text('عائد يومي على Thndr'), findsOneWidget);
    expect(find.text('صندوق مؤشر EGX30'), findsOneWidget);
    expect(find.text('شهادة الأهلي الثلاثية'), findsOneWidget);
    expect(find.text('نوع متوقف'), findsNothing);
    expect(find.text('دهب'), findsOneWidget);
  });

  testWidgets('a failed catalogue still offers every kind', (tester) async {
    await open(
      tester,
      (context) => showAddAssetSheet(context),
      fake: _FailingCatalogue(),
    );

    expect(find.text('منتج بعائد'), findsOneWidget);
    expect(find.text('شهادة'), findsOneWidget);
  });

  testWidgets('gold asks only for gold fields, with no interest choice', (
    tester,
  ) async {
    await open(tester, (context) => showAddAssetSheet(context));
    await tapText(tester, 'دهب');

    expect(find.text('العيار'), findsOneWidget);
    expect(find.text('العائد بيروح فين'), findsNothing);
    expect(find.text('العائد السنوي'), findsNothing);
  });

  testWidgets('a certificate paid at maturity cannot be added along the way', (
    tester,
  ) async {
    await open(tester, (context) => showAddAssetSheet(context));
    await tapText(tester, 'شهادة الأهلي الثلاثية');

    expect(typed('27'), findsOneWidget);
    expect(find.text('أسجله بنفسي'), findsOneWidget);
    expect(find.text('يتضاف على الاستثمار'), findsOneWidget);

    await tester.tap(find.text('كل شهر'));
    await tester.pumpAndSettle();
    await tapText(tester, 'في الآخر');

    expect(find.text('يتضاف على الاستثمار'), findsNothing);
    expect(find.text('يتصرف في حساب'), findsOneWidget);
  });

  testWidgets(
    'a platform product: type, fields, paid out to an account, payload sent',
    (tester) async {
      await open(tester, (context) => showAddAssetSheet(context));
      await tapText(tester, 'عائد يومي على Thndr');

      expect(find.text('أصل جديد · عائد يومي على Thndr'), findsOneWidget);
      expect(typed('20'), findsOneWidget);
      expect(find.text('يتضاف على الاستثمار'), findsOneWidget);
      expect(find.text('يتصرف في حساب'), findsNothing);
      expect(find.text('أسجله بنفسي'), findsNothing);

      await tapText(tester, 'كل شهر');
      await tapText(tester, 'يتصرف في حساب');
      await tester.enterText(fieldFor('المبلغ'), '50000');
      await tapText(tester, 'ضيف الأصل');

      expect(wealth.created, isEmpty);
      expect(find.text('اختار الحساب اللي هيستلم العائد.'), findsOneWidget);

      await tapText(tester, 'اختار حساب');
      await tapText(tester, 'حساب المرتب');
      await tapText(tester, 'ضيف الأصل');

      final body = wealth.created.single;
      expect(body['kind'], 'YIELD_PRODUCT');
      expect(body['investmentTypeId'], 'type-thndr');
      expect(body['name'], 'عائد يومي على Thndr');
      expect(body['principal'], 5000000);
      expect(body['annualRateBp'], 2000);
      expect(body['payoutFrequency'], 'MONTHLY');
      expect(body['yieldHandling'], 'PAYOUT');
      expect(body['payoutAccountId'], 'acc-1');
      expect(body['startDate'], isA<String>());
    },
  );

  testWidgets('a daily product adds its interest to the value', (tester) async {
    await open(tester, (context) => showAddAssetSheet(context));
    await tapText(tester, 'عائد يومي على Thndr');
    await tester.enterText(fieldFor('المبلغ'), '1000');
    await tapText(tester, 'ضيف الأصل');

    final body = wealth.created.single;
    expect(body['payoutFrequency'], 'DAILY');
    expect(body['yieldHandling'], 'COMPOUND');
    expect(body.containsKey('payoutAccountId'), isFalse);
  });

  testWidgets('the detail shows the next payout the server returned', (
    tester,
  ) async {
    await open(
      tester,
      (context) => showHoldingSheet(context, 'h-thndr'),
      fake: FakeWealth(investments: [thndrProduct]),
    );

    expect(find.text('الدفعة الجاية'), findsOneWidget);
    expect(find.text('15 يناير 2027'), findsOneWidget);
    expect(find.text('عائد الدفعة الجاية'), findsOneWidget);
    expect(find.text('1,666.67 ج.م'), findsOneWidget);
    expect(
      find.text(joinDetails(['يتصرف في حساب', 'حساب المرتب'])),
      findsOneWidget,
    );
  });

  testWidgets('no next payout from the server shows none', (tester) async {
    await open(
      tester,
      (context) => showHoldingSheet(context, 'h-thndr'),
      fake: FakeWealth(
        investments: [
          {
            ...thndrProduct,
            'yieldProduct': yieldProductJson(
              nextPeriodDate: null,
              nextPeriodInterest: null,
            ),
          },
        ],
      ),
    );

    expect(find.text('الدفعة الجاية'), findsNothing);
    expect(find.text('عائد الدفعة الجاية'), findsNothing);
  });
}

class _FailingCatalogue extends FakeWealth {
  @override
  Future<Never> investmentTypes() => Future.error(const ApiException.network());
}
