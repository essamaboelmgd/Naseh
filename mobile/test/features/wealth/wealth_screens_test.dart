import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/widgets/naseh_select_field.dart';
import 'package:naseh/features/wealth/presentation/stock_search_field.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/core/widgets/naseh_toggle.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/finance/data/wealth_models.dart';
import 'package:naseh/features/finance/data/wealth_repository.dart';
import 'package:naseh/features/gold/presentation/gold_screen.dart';
import 'package:naseh/features/investments/presentation/investments_screen.dart';
import 'package:naseh/features/networth/presentation/net_worth_screen.dart';
import 'package:naseh/features/wealth/presentation/add_asset_sheet.dart';
import 'package:naseh/features/wealth/presentation/trade_sheet.dart';

import '../../finance_fixtures.dart';
import '../../helpers.dart';
import '../../wealth_fixtures.dart';

void main() {
  late FakeWealth wealth;

  Future<void> show(
    WidgetTester tester,
    Widget screen, {
    FakeWealth? fake,
  }) async {
    usePhoneScreen(tester);
    wealth = fake ?? FakeWealth();
    await tester.pumpWidget(
      testApp(
        screen,
        overrides: [
          meProvider.overrideWithValue(testMe()),
          financeRepositoryProvider.overrideWithValue(FakeFinance()),
          wealthRepositoryProvider.overrideWithValue(wealth),
        ],
      ),
    );
    await tester.pumpAndSettle();
  }

  Future<void> showOver(
    WidgetTester tester,
    Future<void> Function(BuildContext context) open, {
    FakeWealth? fake,
  }) async {
    await show(
      tester,
      Builder(
        builder: (context) => Scaffold(
          body: TextButton(
            onPressed: () => open(context),
            child: const SizedBox.expand(),
          ),
        ),
      ),
      fake: fake,
    );
    await tester.tap(find.byType(TextButton));
    await tester.pumpAndSettle();
  }

  group('net worth', () {
    testWidgets('shows the total and every asset class from the API', (
      tester,
    ) async {
      await show(tester, const NetWorthScreen());

      expect(find.text('186,400'), findsOneWidget);
      expect(find.text('168,000'), findsOneWidget);
      expect(find.text('21,150'), findsOneWidget);
      expect(find.text('بتملك إيه'), findsOneWidget);
      expect(find.textContaining('65,150'), findsOneWidget);
    });

    testWidgets('picking another range asks the server for it', (tester) async {
      await show(tester, const NetWorthScreen());

      await tester.tap(find.textContaining('في 3 شهور'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('سنة'));
      await tester.pumpAndSettle();

      expect(wealth.ranges.last, NetWorthRange.year);
    });

    testWidgets('a failed load offers a retry', (tester) async {
      await show(tester, const NetWorthScreen(), fake: _FailingWorth());

      expect(find.text('جرّب تاني'), findsOneWidget);
    });
  });

  group('gold', () {
    testWidgets('lists the karat prices and the alerts', (tester) async {
      await show(tester, const GoldScreen());

      expect(find.text('168,000'), findsOneWidget);
      expect(find.text('عيار 21'), findsOneWidget);
      expect(find.textContaining('نبهني لو عيار 21 نزل تحت'), findsOneWidget);
    });

    testWidgets('switching an alert off sends enabled false', (tester) async {
      await show(tester, const GoldScreen());

      await tester.tap(find.byType(NasehToggle).first);
      await tester.pumpAndSettle();

      expect(wealth.alertUpdates.single.$1, 'alert-1');
      expect(wealth.alertUpdates.single.$2, containsPair('enabled', false));
    });

    testWidgets('without a price it says the value is at purchase price', (
      tester,
    ) async {
      await show(
        tester,
        const GoldScreen(),
        fake: FakeWealth(goldData: goldJson(hasPrice: false)),
      );

      expect(
        find.text('لسه مفيش سعر للدهب، فالقيمة بسعر الشراء.'),
        findsOneWidget,
      );
    });
  });

  group('investments', () {
    testWidgets('shows the summary and the grouped holdings', (tester) async {
      await show(tester, const InvestmentsScreen());

      expect(find.text('75,800'), findsOneWidget);
      expect(find.textContaining('7,850'), findsOneWidget);
      expect(find.text('أسهم البورصة المصرية'), findsOneWidget);
      expect(find.text('شهادات وكريبتو'), findsOneWidget);
    });

    testWidgets('the certificates tab asks only for certificates', (
      tester,
    ) async {
      await show(tester, const InvestmentsScreen());

      await tester.tap(find.text('شهادات').first);
      await tester.pumpAndSettle();

      expect(find.text('شهادة الأهلي 27%'), findsOneWidget);
      expect(find.text('CIB · COMI'), findsNothing);
    });

    testWidgets('nothing yet shows the empty state', (tester) async {
      await show(
        tester,
        const InvestmentsScreen(),
        fake: FakeWealth(investments: const []),
      );

      expect(find.text('أسهم البورصة المصرية'), findsNothing);
    });
  });

  group('sheets', () {
    testWidgets('a linked sale sends the receiving account', (tester) async {
      final holding = Holding.fromJson(goldHoldingJson());
      await showOver(
        tester,
        (context) => showTradeSheet(context, holding, TradeType.sell),
        fake: FakeWealth(goldData: goldJson(holdings: [goldHoldingJson()])),
      );
      final fields = find.byType(TextField);
      await tester.enterText(fields.at(0), '5');
      await tester.enterText(fields.at(1), '2000');
      final selector = find.text('سجّل الأصل بس');
      await tester.ensureVisible(selector);
      await tester.tap(selector);
      await tester.pumpAndSettle();
      await tester.tap(find.text('كاش').last);
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.text('سجّل البيع'));
      await tester.tap(find.text('سجّل البيع'));
      await tester.pumpAndSettle();
      expect(wealth.trades.single.$3, {
        'quantity': '5',
        'totalAmount': 200000,
        'accountId': 'acc-cash',
      });
    });

    testWidgets('selling sends the quantity and the total', (tester) async {
      final holding = Holding.fromJson(goldHoldingJson());
      await showOver(
        tester,
        (context) => showTradeSheet(context, holding, TradeType.sell),
        fake: FakeWealth(goldData: goldJson(holdings: [goldHoldingJson()])),
      );

      final fields = find.byType(TextField);
      await tester.enterText(fields.at(0), '5');
      await tester.enterText(fields.at(1), '2000');
      await tester.tap(find.text('سجّل البيع'));
      await tester.pumpAndSettle();

      expect(wealth.trades.single.$1, 'h-gold');
      expect(wealth.trades.single.$2, TradeType.sell);
      expect(wealth.trades.single.$3, {'quantity': '5', 'totalAmount': 200000});
    });

    testWidgets('an empty trade is not sent', (tester) async {
      final holding = Holding.fromJson(goldHoldingJson());
      await showOver(
        tester,
        (context) => showTradeSheet(context, holding, TradeType.buy),
      );

      await tester.tap(find.text('سجّل الشراء'));
      await tester.pumpAndSettle();

      expect(wealth.trades, isEmpty);
      expect(find.text('اكتب كمية أكبر من صفر.'), findsOneWidget);
    });

    testWidgets('the add asset sheet offers every kind', (tester) async {
      await showOver(tester, (context) => showAddAssetSheet(context));

      for (final label in ['دهب', 'أسهم', 'شهادة', 'كريبتو']) {
        expect(find.textContaining(label), findsWidgets);
      }
    });

    testWidgets('the free plan limit opens the upsell instead of an error', (
      tester,
    ) async {
      await showOver(
        tester,
        (context) => showAddAssetSheet(context, kind: HoldingKind.stock),
        fake: FakeWealth(
          createError: const ApiException(402, 'PLAN_LIMIT_REACHED', {
            'limit': 'holdings',
          }),
        ),
      );

      await tester.tap(find.byType(StockSearchField));
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextField).last, 'COMI');
      await tester.pumpAndSettle();
      await tester.tap(find.byType(SelectRow).first);
      await tester.pumpAndSettle();

      final fields = find.byType(TextField);
      await tester.enterText(fields.at(fields.evaluate().length - 3), '10');
      await tester.enterText(fields.at(fields.evaluate().length - 2), '72');
      await tester.tap(find.text('ضيف الأصل'));
      await tester.pumpAndSettle();

      expect(wealth.created, isEmpty);
      expect(find.text('وصلت للحد الأقصى'), findsOneWidget);
    });
  });
}

class _FailingWorth extends FakeWealth {
  @override
  Future<NetWorth> netWorth(NetWorthRange range) =>
      Future.error(const ApiException.network());
}
