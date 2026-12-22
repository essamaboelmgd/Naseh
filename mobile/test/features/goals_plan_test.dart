import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/finance/data/finance_models.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/finance/data/goal_models.dart';
import 'package:naseh/features/finance/data/plan_models.dart';
import 'package:naseh/features/goals/presentation/contribution_sheet.dart';
import 'package:naseh/features/goals/presentation/goal_detail_screen.dart';
import 'package:naseh/features/goals/presentation/goal_sheet.dart';
import 'package:naseh/features/goals/presentation/goals_screen.dart';
import 'package:naseh/features/home/presentation/home_screen.dart';
import 'package:naseh/features/plan/presentation/plan_screen.dart';

import '../design_fixtures.dart';
import '../design_plan_fixtures.dart';
import '../finance_fixtures.dart';
import '../goal_fixtures.dart';
import '../helpers.dart';

void main() {
  group('models', () {
    test('a goal list parses its summary and the finished goal', () {
      final list = GoalList.fromJson(
        goalListJson(designGoals(), summary: designGoalSummary()),
      );

      expect(list.active, hasLength(4));
      expect(list.summary.lastCompleted?.name, 'موبايل جديد');
      expect(list.summary.recentContributions, hasLength(1));
    });

    test('a plan parses its health score and buckets', () {
      final plan = FinancialPlan.fromJson(planJson());

      expect(plan.health.score, 72);
      expect(plan.health.delta, 6);
      expect(plan.splitOf(PlanStrategy.rule503020), isNotNull);
    });

    test('a dashboard carries safe to spend and the goals', () {
      final dashboard = Dashboard.fromJson(dashboardJson());

      expect(dashboard.safeToSpend, isNotNull);
      expect(dashboard.goals, isNotEmpty);
    });
  });

  group('flows', () {
    late FakeFinance fake;

    Future<void> show(
      WidgetTester tester,
      Widget screen, {
      FakeFinance? finance,
    }) async {
      usePhoneScreen(tester);
      fake = finance ?? DesignPlanFinance();
      await tester.pumpWidget(
        testApp(
          screen,
          overrides: [
            meProvider.overrideWithValue(testMe(name: 'عمر')),
            financeRepositoryProvider.overrideWithValue(fake),
          ],
        ),
      );
      await tester.pumpAndSettle();
    }

    Future<void> showSheet(
      WidgetTester tester,
      Future<void> Function(BuildContext) open, {
      FakeFinance? finance,
    }) async {
      await show(
        tester,
        Builder(
          builder: (context) => Scaffold(
            body: TextButton(
              onPressed: () => open(context),
              child: const Text('open'),
            ),
          ),
        ),
        finance: finance,
      );
      await tester.tap(find.text('open'));
      await tester.pumpAndSettle();
    }

    testWidgets('creating a goal sends the amounts in piastres', (
      tester,
    ) async {
      await showSheet(tester, (context) => showGoalSheet(context));

      await tester.enterText(find.byType(TextField).at(0), 'عربية');
      await tester.enterText(find.byType(TextField).at(1), '50000');
      await tester.enterText(find.byType(TextField).at(2), '1000');
      await tester.tap(find.text('ضيف الهدف'));
      await tester.pumpAndSettle();

      final body = fake.createdGoals.single;
      expect(body['name'], 'عربية');
      expect(body['targetAmount'], 5000000);
      expect(body['monthlyContribution'], 100000);
    });

    testWidgets('a goal needs a name and a target', (tester) async {
      await showSheet(tester, (context) => showGoalSheet(context));

      await tester.tap(find.text('ضيف الهدف'));
      await tester.pumpAndSettle();

      expect(fake.createdGoals, isEmpty);
    });

    testWidgets('the free plan limit shows the upgrade prompt', (tester) async {
      await showSheet(
        tester,
        (context) => showGoalSheet(context),
        finance: _LimitedFinance(),
      );

      await tester.enterText(find.byType(TextField).at(0), 'عربية');
      await tester.enterText(find.byType(TextField).at(1), '50000');
      await tester.tap(find.text('ضيف الهدف'));
      await tester.pumpAndSettle();

      expect(find.byType(SnackBar), findsOneWidget);
    });

    testWidgets('depositing records the amount against the goal', (
      tester,
    ) async {
      final trip = Goal.fromJson(goalJson(id: 'goal-trip'));
      await showSheet(
        tester,
        (context) =>
            showContributionSheet(context, trip, ContributionType.deposit),
      );

      await tester.enterText(find.byType(TextField).first, '500');
      await tester.tap(find.text('ضيف').last);
      await tester.pumpAndSettle();

      final (id, body) = fake.contributions.single;
      expect(id, 'goal-trip');
      expect(body['amount'], 50000);
      expect(body['type'], 'DEPOSIT');
    });

    testWidgets('the goals screen shows the priority goal first', (
      tester,
    ) async {
      await show(tester, const GoalsScreen());

      expect(find.text('صندوق الطوارئ'), findsOneWidget);
      expect(find.text('مصيف الساحل'), findsWidgets);
      expect(find.textContaining('خلّصت هدف'), findsOneWidget);
    });

    testWidgets('the goal detail shows its deposits', (tester) async {
      await show(
        tester,
        GoalDetailScreen(id: 'goal-trip', clock: () => designDay),
      );

      expect(find.text('إيداع شهري'), findsOneWidget);
      expect(find.text('إيداع إضافي'), findsOneWidget);
    });

    testWidgets('home shows what is safe to spend and the goals', (
      tester,
    ) async {
      await show(tester, const HomeScreen());
      await tester.scrollUntilVisible(
        find.text('الأهداف'),
        300,
        scrollable: find.byType(Scrollable).first,
      );

      expect(find.text('الأهداف'), findsOneWidget);
      expect(find.text('تقدر تصرف النهارده'), findsOneWidget);
    });

    testWidgets('switching strategy updates the plan', (tester) async {
      await show(tester, const PlanScreen());

      await tester.scrollUntilVisible(
        find.text('غيّر طريقة التوزيع'),
        300,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.ensureVisible(find.text('غيّر طريقة التوزيع'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('غيّر طريقة التوزيع'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('ادخر الأول'));
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.text('احفظ التوزيع'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('احفظ التوزيع'));
      await tester.pumpAndSettle();

      expect(fake.planUpdates.single['strategy'], 'PAY_YOURSELF_FIRST');
      expect(fake.planUpdates.single['allocation'], isNull);
    });
  });
}

class _LimitedFinance extends DesignPlanFinance {
  @override
  Future<Goal> createGoal(Map<String, Object?> body) =>
      throw const ApiException(402, 'PLAN_LIMIT_REACHED');
}
