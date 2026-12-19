@Tags(['golden'])
library;

import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/finance/data/goal_models.dart';
import 'package:naseh/features/goals/presentation/contribution_sheet.dart';
import 'package:naseh/features/goals/presentation/goal_detail_screen.dart';
import 'package:naseh/features/goals/presentation/goal_sheet.dart';
import 'package:naseh/features/goals/presentation/goals_screen.dart';
import 'package:naseh/features/home/presentation/home_screen.dart';
import 'package:naseh/features/home/presentation/home_shell.dart';
import 'package:naseh/features/plan/presentation/plan_screen.dart';

import '../design_fixtures.dart';
import '../design_plan_fixtures.dart';
import '../finance_fixtures.dart';
import '../goal_fixtures.dart';
import '../helpers.dart';

/// Planning screens and sheets that have no Figma frame, drawn with content
/// shaped like the frames' so they can be judged next to them.
/// Regenerate with `flutter test test/goldens/design_plan_extra_golden_test.dart --update-goldens`.
void main() {
  Future<void> show(
    WidgetTester tester,
    Widget screen, {
    FakeFinance? finance,
    int? tab,
    double height = 844,
    List<Override> overrides = const [],
  }) async {
    usePhoneScreen(tester);
    tester.view.physicalSize = Size(390, height) * 2;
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
          financeRepositoryProvider.overrideWithValue(
            finance ?? DesignPlanFinance(),
          ),
          ...overrides,
        ],
      ),
    );
    await tester.pumpAndSettle();
  }

  Future<void> showOver(
    WidgetTester tester,
    Future<void> Function(BuildContext context) open, {
    FakeFinance? finance,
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
      finance: finance,
    );
    await tester.tap(find.byType(TextButton));
    await tester.pumpAndSettle();
  }

  Future<void> expectGolden(String name) => expectLater(
    find.byType(MaterialApp),
    matchesGoldenFile('design_x_$name.png'),
  );

  final trip = Goal.fromJson(goalJson(id: 'goal-trip'));

  testWidgets('plan, the whole page', (tester) async {
    await show(tester, const PlanScreen(), height: 2000);
    await expectGolden('plan_full');
  });

  testWidgets('plan without an emergency fund or a score', (tester) async {
    await show(
      tester,
      const PlanScreen(),
      finance: DesignPlanFinance(
        plan: planJson(
          emergencyGoal: false,
          health: healthJson(score: null, delta: null),
          insights: const [],
        ),
      ),
      height: 1400,
    );
    await expectGolden('plan_empty');
  });

  testWidgets('goals, the whole page', (tester) async {
    await show(tester, const GoalsScreen(), height: 1500);
    await expectGolden('goals_full');
  });

  testWidgets('no goals', (tester) async {
    await show(
      tester,
      const GoalsScreen(),
      finance: DesignPlanFinance()..goalData.clear(),
      tab: 2,
    );
    await expectGolden('goals_empty');
  });

  testWidgets('goal sheet, new', (tester) async {
    await showOver(
      tester,
      (context) => showGoalSheet(context, canBeEmergency: true),
    );
    await expectGolden('goal_sheet');
  });

  testWidgets('goal sheet, edit', (tester) async {
    await showOver(tester, (context) => showGoalSheet(context, editing: trip));
    await expectGolden('goal_sheet_edit');
  });

  testWidgets('deposit sheet', (tester) async {
    await showOver(
      tester,
      (context) => showContributionSheet(
        context,
        trip,
        ContributionType.deposit,
        clock: () => DateTime(2026, 12, 15, 12),
      ),
    );
    await expectGolden('goal_deposit_sheet');
  });

  testWidgets('withdraw sheet', (tester) async {
    await showOver(
      tester,
      (context) => showContributionSheet(
        context,
        trip,
        ContributionType.withdrawal,
        clock: () => DateTime(2026, 12, 15, 12),
      ),
    );
    await expectGolden('goal_withdraw_sheet');
  });

  testWidgets('goal menu', (tester) async {
    await show(
      tester,
      GoalDetailScreen(id: 'goal-trip', clock: () => designDay),
    );
    await tester.tap(find.byTooltip('خيارات الهدف'));
    await tester.pumpAndSettle();
    await expectGolden('goal_menu');
  });

  testWidgets('all contributions', (tester) async {
    await show(
      tester,
      GoalDetailScreen(id: 'goal-trip', clock: () => designDay),
    );
    await tester.tap(find.text('الكل'));
    await tester.pumpAndSettle();
    await expectGolden('goal_contributions');
  });

  testWidgets('plan settings sheet', (tester) async {
    await show(tester, const PlanScreen());
    await tester.tap(find.byTooltip('إعدادات الخطة'));
    await tester.pumpAndSettle();
    await expectGolden('plan_settings');
  });

  testWidgets('health explainer', (tester) async {
    await show(tester, const PlanScreen());
    await tester.tap(find.text('إزاي بنحسبها'));
    await tester.pumpAndSettle();
    await expectGolden('health_explainer');
  });

  testWidgets('home with the safe-to-spend card and goals', (tester) async {
    await show(tester, const HomeScreen(), height: 1900);
    await expectGolden('home_safe');
  });

  testWidgets('home, spent over the plan', (tester) async {
    await show(
      tester,
      const HomeScreen(),
      finance: DesignPlanFinance(
        safeToSpend: safeToSpendJson(
          status: 'OVER',
          available: 0,
          allowance: 0,
        ),
      ),
      height: 1900,
    );
    await expectGolden('home_safe_over');
  });
}
