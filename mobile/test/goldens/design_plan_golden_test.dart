@Tags(['golden'])
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/goals/presentation/goal_detail_screen.dart';
import 'package:naseh/features/goals/presentation/goals_screen.dart';
import 'package:naseh/features/home/presentation/home_shell.dart';
import 'package:naseh/features/plan/presentation/plan_screen.dart';

import '../design_fixtures.dart';
import '../design_plan_fixtures.dart';
import '../finance_fixtures.dart';
import '../helpers.dart';

/// The planning screens that have a Figma frame (C3, C4, C5), with content
/// shaped like the frames'.
void main() {
  Future<void> show(
    WidgetTester tester,
    Widget screen, {
    FakeFinance? finance,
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
          financeRepositoryProvider.overrideWithValue(
            finance ?? DesignPlanFinance(),
          ),
        ],
      ),
    );
    await tester.pumpAndSettle();
  }

  Future<void> expectGolden(String name) => expectLater(
    find.byType(MaterialApp),
    matchesGoldenFile('design_$name.png'),
  );

  testWidgets('C3 plan', (tester) async {
    await show(tester, const PlanScreen(), tab: 2);
    await expectGolden('c3_plan');
  });

  testWidgets('C4 goals', (tester) async {
    await show(tester, const GoalsScreen(), tab: 2);
    await expectGolden('c4_goals');
  });

  testWidgets('C5 goal detail', (tester) async {
    await show(
      tester,
      GoalDetailScreen(id: 'goal-trip', clock: () => designDay),
      pushed: true,
    );
    await expectGolden('c5_goal_detail');
  });
}

/// Puts [screen] on top of another route, so its back button shows.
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
