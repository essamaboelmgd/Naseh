@Tags(['golden'])
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/finance/data/wealth_models.dart';
import 'package:naseh/features/finance/data/wealth_repository.dart';
import 'package:naseh/features/gold/presentation/gold_screen.dart';
import 'package:naseh/features/home/presentation/home_shell.dart';
import 'package:naseh/features/investments/presentation/investments_screen.dart';
import 'package:naseh/features/networth/presentation/net_worth_screen.dart';
import 'package:naseh/features/networth/presentation/net_worth_sheets.dart';
import 'package:naseh/features/wealth/presentation/add_asset_sheet.dart';
import 'package:naseh/features/wealth/presentation/alert_sheet.dart';
import 'package:naseh/features/wealth/presentation/holding_sheet.dart';
import 'package:naseh/features/wealth/presentation/limit_sheet.dart';
import 'package:naseh/features/wealth/presentation/stock_search_field.dart';
import 'package:naseh/features/wealth/presentation/trade_sheet.dart';

import '../finance_fixtures.dart';
import '../helpers.dart';
import '../wealth_fixtures.dart';

/// Phase 6 screens and sheets that have no Figma frame, drawn with content
/// shaped like the frames'. Regenerate with
/// `flutter test test/goldens/design_wealth_extra_golden_test.dart --update-goldens`.
void main() {
  Future<void> show(
    WidgetTester tester,
    Widget screen, {
    FakeWealth? wealth,
    int? tab,
  }) async {
    usePhoneScreen(tester);
    const statusBar = FakeViewPadding(top: 43 * 2);
    tester.view
      ..padding = statusBar
      ..viewPadding = statusBar;
    final page = tab == null
        ? screen
        : Scaffold(
            extendBody: true,
            body: screen,
            bottomNavigationBar: NasehBottomNav(
              current: tab,
              onSelect: (_) {},
              onRecord: () {},
            ),
          );
    await tester.pumpWidget(
      testApp(
        page,
        overrides: [
          meProvider.overrideWithValue(testMe(name: 'عمر')),
          financeRepositoryProvider.overrideWithValue(FakeFinance()),
          wealthRepositoryProvider.overrideWithValue(wealth ?? FakeWealth()),
        ],
      ),
    );
    await tester.pumpAndSettle();
  }

  Future<void> showOver(
    WidgetTester tester,
    Future<void> Function(BuildContext context) open, {
    FakeWealth? wealth,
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
      wealth: wealth,
    );
    await tester.tap(find.byType(TextButton));
    await tester.pumpAndSettle();
  }

  Future<void> expectGolden(String name) => expectLater(
    find.byType(MaterialApp),
    matchesGoldenFile('design_x_$name.png'),
  );

  final poundGold = goldJson(
    pound: 3192000,
    holdings: [
      goldHoldingJson(),
      goldHoldingJson(id: 'h-gold-18', karat: 18, quantity: '2', value: 684000),
    ],
  );

  testWidgets('net worth with nothing yet', (tester) async {
    await show(
      tester,
      const NetWorthScreen(),
      tab: 2,
      wealth: FakeWealth(
        netWorthData: netWorthJson(
          netWorth: 0,
          change: null,
          allocation: const [],
          liabilities: 0,
          items: const [],
          series: const [0],
        ),
      ),
    );
    await expectGolden('net_worth_empty');
  });

  testWidgets('net worth with old prices and other currencies', (tester) async {
    await show(
      tester,
      const NetWorthScreen(),
      tab: 2,
      wealth: FakeWealth(
        netWorthData: netWorthJson(
          stale: true,
          change: changeJson(-120000, -64, since: '2026-09-14'),
          otherCurrencies: [
            {'currency': 'USD', 'total': 150000},
          ],
        ),
      ),
    );
    await expectGolden('net_worth_notes');
  });

  testWidgets('net worth range sheet', (tester) async {
    await showOver(tester, (context) => showRangeSheet(context));
    await expectGolden('net_worth_range');
  });

  testWidgets('what you owe', (tester) async {
    await showOver(
      tester,
      (context) => showLiabilitiesSheet(
        context,
        items: NetWorth.fromJson(netWorthJson()).liabilities,
        total: 6515000,
        currency: 'EGP',
      ),
    );
    await expectGolden('liabilities_sheet');
  });

  testWidgets('real estate and other assets', (tester) async {
    await showOver(
      tester,
      (context) => showManualAssetsSheet(context),
      wealth: FakeWealth(
        manual: [
          holdingJson(
            id: 'h-flat',
            kind: 'REAL_ESTATE',
            name: 'شقة التجمع',
            value: 250000000,
            priceStatus: 'NOT_APPLICABLE',
          ),
          holdingJson(
            id: 'h-car',
            kind: 'OTHER',
            name: 'عربية',
            value: 45000000,
            priceStatus: 'NOT_APPLICABLE',
          ),
        ],
      ),
    );
    await expectGolden('manual_assets_sheet');
  });

  testWidgets('gold with a pound price and purchases', (tester) async {
    await show(
      tester,
      const GoldScreen(),
      wealth: FakeWealth(goldData: poundGold),
    );
    await expectGolden('gold_full');
  });

  testWidgets('gold before any price', (tester) async {
    await show(
      tester,
      const GoldScreen(),
      wealth: FakeWealth(goldData: goldJson(hasPrice: false, alerts: const [])),
    );
    await expectGolden('gold_no_price');
  });

  testWidgets('gold with a fired alert', (tester) async {
    await show(
      tester,
      const GoldScreen(),
      wealth: FakeWealth(
        goldData: goldJson(alerts: [alertJson(status: 'TRIGGERED')]),
      ),
    );
    await expectGolden('gold_alert_fired');
  });

  testWidgets('investments with nothing yet', (tester) async {
    await show(
      tester,
      const InvestmentsScreen(),
      tab: 2,
      wealth: FakeWealth(investments: const []),
    );
    await expectGolden('investments_empty');
  });

  testWidgets('investments, certificates', (tester) async {
    await show(tester, const InvestmentsScreen(), tab: 2);
    await tester.tap(find.text('شهادات').first);
    await tester.pumpAndSettle();
    await expectGolden('investments_certificates');
  });

  testWidgets('add an asset, pick a kind', (tester) async {
    await showOver(tester, (context) => showAddAssetSheet(context));
    await expectGolden('add_asset_kinds');
  });

  testWidgets('add gold', (tester) async {
    await showOver(
      tester,
      (context) => showAddAssetSheet(context, kind: HoldingKind.gold),
    );
    await expectGolden('holding_form_gold');
  });

  testWidgets('add a stock', (tester) async {
    await showOver(
      tester,
      (context) => showAddAssetSheet(context, kind: HoldingKind.stock),
      wealth: FakeWealth(
        quotes: [
          for (final (symbol, name) in [
            ('COMI', 'البنك التجاري الدولي'),
            ('TMGH', 'طلعت مصطفى'),
            ('CIEB', 'كريدي أجريكول مصر'),
          ])
            {
              'kind': 'STOCK',
              'symbol': symbol,
              'name': name,
              'price': 7200,
              'stale': false,
            },
        ],
      ),
    );
    await tester.tap(find.byType(StockSearchField));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).last, 'c');
    await tester.pumpAndSettle();
    await expectGolden('holding_form_stock');
  });

  testWidgets('add a certificate', (tester) async {
    await showOver(
      tester,
      (context) => showAddAssetSheet(context, kind: HoldingKind.certificate),
    );
    await expectGolden('holding_form_certificate');
  });

  testWidgets('a stock', (tester) async {
    await showOver(tester, (context) => showHoldingSheet(context, 'h-comi'));
    await expectGolden('holding_stock');
  });

  testWidgets('a certificate', (tester) async {
    await showOver(tester, (context) => showHoldingSheet(context, 'h-cert'));
    await expectGolden('holding_certificate');
  });

  testWidgets('sell gold', (tester) async {
    final holding = Holding.fromJson(goldHoldingJson());
    await showOver(
      tester,
      (context) => showTradeSheet(context, holding, TradeType.sell),
    );
    await expectGolden('trade_sell');
  });

  testWidgets('new price alert', (tester) async {
    await showOver(tester, (context) => showAlertSheet(context));
    await expectGolden('alert_new');
  });

  testWidgets('edit a price alert', (tester) async {
    final alert = PriceAlert.fromJson(alertJson());
    await showOver(
      tester,
      (context) => showAlertSheet(context, editing: alert),
    );
    await expectGolden('alert_edit');
  });

  testWidgets('holdings limit', (tester) async {
    await showOver(tester, (context) => showHoldingsLimitSheet(context));
    await expectGolden('holdings_limit');
  });

  testWidgets('net worth failed to load', (tester) async {
    await show(tester, const NetWorthScreen(), tab: 2, wealth: _Failing());
    await expectGolden('net_worth_error');
  });
}

class _Failing extends FakeWealth {
  @override
  Future<NetWorth> netWorth(NetWorthRange range) =>
      Future.error(const ApiException.network());
}
