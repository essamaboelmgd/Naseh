@Tags(['golden'])
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/finance/data/wealth_repository.dart';
import 'package:naseh/features/wealth/presentation/add_asset_sheet.dart';
import 'package:naseh/features/wealth/presentation/holding_sheet.dart';

import '../finance_fixtures.dart';
import '../helpers.dart';
import '../wealth_fixtures.dart';

/// The add-investment flow (catalogue, product fields, interest handling) and
/// a yield product's detail, light and dark. Regenerate with
/// `flutter test test/goldens/design_investment_flow_golden_test.dart --update-goldens`.
void main() {
  Future<void> showOver(
    WidgetTester tester,
    Future<void> Function(BuildContext context) open, {
    required bool dark,
  }) async {
    usePhoneScreen(tester);
    const statusBar = FakeViewPadding(top: 43 * 2);
    tester.view
      ..padding = statusBar
      ..viewPadding = statusBar;
    await tester.pumpWidget(
      testApp(
        Builder(
          builder: (context) => Scaffold(
            body: TextButton(
              onPressed: () => open(context),
              child: const SizedBox.expand(),
            ),
          ),
        ),
        dark: dark,
        overrides: [
          meProvider.overrideWithValue(testMe(name: 'عمر')),
          financeRepositoryProvider.overrideWithValue(FakeFinance()),
          wealthRepositoryProvider.overrideWithValue(
            FakeWealth(types: investmentCatalogue, investments: [thndrProduct]),
          ),
        ],
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.byType(TextButton));
    await tester.pumpAndSettle();
  }

  Future<void> expectGolden(String name) => expectLater(
    find.byType(MaterialApp),
    matchesGoldenFile('design_x_$name.png'),
  );

  for (final dark in [false, true]) {
    final suffix = dark ? '_dark' : '';

    testWidgets('investment types catalogue$suffix', (tester) async {
      await showOver(
        tester,
        (context) => showAddAssetSheet(context),
        dark: dark,
      );
      await expectGolden('investment_types$suffix');
    });

    testWidgets('yield product form, paid out$suffix', (tester) async {
      await showOver(
        tester,
        (context) => showAddAssetSheet(context, today: DateTime(2026, 12, 22)),
        dark: dark,
      );
      await tester.tap(find.text('عائد يومي على Thndr'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('كل شهر'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('يتصرف في حساب'));
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(
        find.text('الحساب اللي هيستلم العائد'),
        200,
        scrollable: find.byType(Scrollable).last,
      );
      await tester.pumpAndSettle();
      await expectGolden('holding_form_yield$suffix');
    });

    testWidgets('yield product detail$suffix', (tester) async {
      await showOver(
        tester,
        (context) => showHoldingSheet(context, 'h-thndr'),
        dark: dark,
      );
      await expectGolden('holding_yield$suffix');
    });
  }
}
