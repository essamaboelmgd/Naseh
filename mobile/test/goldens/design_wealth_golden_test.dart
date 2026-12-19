@Tags(['golden'])
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/finance/data/wealth_repository.dart';
import 'package:naseh/features/gold/presentation/gold_screen.dart';
import 'package:naseh/features/home/presentation/home_shell.dart';
import 'package:naseh/features/investments/presentation/investments_screen.dart';
import 'package:naseh/features/networth/presentation/net_worth_screen.dart';

import '../finance_fixtures.dart';
import '../helpers.dart';
import '../wealth_fixtures.dart';

/// The phase 6 screens that have a Figma frame (D4, D5, D6).
void main() {
  Future<void> show(
    WidgetTester tester,
    Widget screen, {
    FakeWealth? wealth,
    int? tab,
    bool pushed = false,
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
        pushed ? _Pushed(page) : page,
        overrides: [
          meProvider.overrideWithValue(testMe(name: 'عمر')),
          financeRepositoryProvider.overrideWithValue(FakeFinance()),
          wealthRepositoryProvider.overrideWithValue(wealth ?? FakeWealth()),
        ],
      ),
    );
    await tester.pumpAndSettle();
  }

  Future<void> expectGolden(String name) => expectLater(
    find.byType(MaterialApp),
    matchesGoldenFile('design_$name.png'),
  );

  testWidgets('D4 net worth', (tester) async {
    await show(tester, const NetWorthScreen(), tab: 2);
    await expectGolden('d4_net_worth');
  });

  testWidgets('D5 gold', (tester) async {
    await show(tester, const GoldScreen(), pushed: true);
    await expectGolden('d5_gold');
  });

  testWidgets('D6 investments', (tester) async {
    await show(tester, const InvestmentsScreen(), tab: 2);
    await expectGolden('d6_investments');
  });
}

class _Pushed extends StatelessWidget {
  const _Pushed(this.screen);

  final Widget screen;

  @override
  Widget build(BuildContext context) {
    return Navigator(
      onGenerateInitialRoutes: (_, _) => [
        MaterialPageRoute<void>(builder: (_) => const SizedBox()),
        MaterialPageRoute<void>(builder: (_) => screen),
      ],
    );
  }
}
