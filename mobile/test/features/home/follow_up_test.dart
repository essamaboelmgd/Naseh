import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/core/theme/tokens.g.dart';
import 'package:naseh/core/theme/naseh_palette.dart';
import 'package:naseh/features/budgets/presentation/budgets_screen.dart';
import 'package:naseh/features/debts/presentation/debts_screen.dart';
import 'package:naseh/features/finance/data/debt_models.dart';
import 'package:naseh/features/finance/data/finance_models.dart';
import 'package:naseh/features/finance/data/goal_models.dart';
import 'package:naseh/features/finance/data/planning_models.dart';
import 'package:naseh/features/goals/presentation/goals_screen.dart';
import 'package:naseh/features/home/application/follow_up.dart';
import 'package:naseh/features/home/presentation/follow_up_card.dart';
import 'package:naseh/features/home/presentation/home_accounts.dart';
import 'package:naseh/features/home/presentation/safe_to_spend_card.dart';
import 'package:naseh/features/home/presentation/top_categories.dart';
import 'package:naseh/features/home/presentation/upcoming_card.dart';

import '../../app_harness.dart';
import '../../finance_fixtures.dart';
import '../../goal_fixtures.dart';
import '../../helpers.dart';
import '../../planning_fixtures.dart';

Budget _budget(String name, {bool over = false}) => Budget.fromJson(
  budgetJson(
    name: name,
    amount: 100000,
    spent: over ? 120000 : 82000,
    status: over ? 'OVER' : 'NEAR',
  ),
);

Goal _goal(Json json) => Goal.fromJson(json);

DebtsOverview _debts(int lent, int borrowed, {int overdue = 0}) =>
    DebtsOverview(
      lent: lent,
      borrowed: borrowed,
      net: lent - borrowed,
      overdueCount: overdue,
    );

void main() {
  test('budgets: an invitation, the most used, then how many are over', () {
    expect(budgetsSignal([], 'EGP').text, 'حدّد سقف لمصروفك وتابعه.');
    expect(budgetsSignal([_budget('أكل')], 'EGP'), (
      text: 'أكل: 820 من 1,000 ج.م (82%)',
      alert: null,
    ));
    expect(budgetsSignal([_budget('أكل', over: true), _budget('بيت')], 'EGP'), (
      text: null,
      alert: 'أكل: عدّت الحد بـ200 ج.م',
    ));
    Budget over(int i) => _budget('$i', over: true);
    expect(budgetsSignal([over(1), over(2)], 'EGP').alert, 'عدّوا الحد: 1 و2');
    expect(
      budgetsSignal([over(1), over(2), over(3)], 'EGP').alert,
      '3 ميزانيات أو أكتر عدّت الحد',
    );
  });

  test('goals: an invitation, the first unfinished one, or all done', () {
    expect(goalsSignal([], 'EGP').text, 'ابدأ بهدف صغير وحوّش له.');
    final open = _goal(goalJson(target: 100000, saved: 40000));
    expect(
      goalsSignal([open], 'EGP').text,
      'مصيف الساحل: 400 من 1,000 ج.م (40%)',
    );
    final done = _goal(
      goalJson(
        target: 100000,
        saved: 100000,
        status: 'DONE',
        completedAt: '2026-12-01T00:00:00.000Z',
      ),
    );
    expect(goalsSignal([done], 'EGP').text, 'كل أهدافك اتحققت.');
  });

  test('debts: an invitation, both sides, and what is late', () {
    expect(
      debtsSignal(DebtsOverview.none, 'EGP').text,
      'تابع اللي ليك واللي عليك.',
    );
    expect(debtsSignal(_debts(300000, 0), 'EGP').text, 'ليك 3,000 ج.م');
    expect(debtsSignal(_debts(0, 300000), 'EGP').text, 'عليك 3,000 ج.م');
    expect(
      debtsSignal(_debts(500000, 490000), 'EGP').text,
      'ليك 5,000 ج.م · عليك 4,900 ج.م',
    );
    expect(debtsSignal(_debts(0, 0, overdue: 1), 'EGP'), (
      text: null,
      alert: 'متأخر: دين واحد',
    ));
    final late = debtsSignal(_debts(300000, 0, overdue: 2), 'EGP');
    expect(late.alert, 'متأخر: دينين');
  });

  testWidgets('the card always has its three rows and colours an alert red', (
    tester,
  ) async {
    usePhoneScreen(tester);
    final dashboard = Dashboard.fromJson({
      ...dashboardJson(),
      'budgets': <Json>[],
      'goals': <Json>[],
      'debts': {'lent': 0, 'borrowed': 0, 'net': 0, 'overdueCount': 1},
    });
    await tester.pumpWidget(
      testApp(Scaffold(body: FollowUpCard(dashboard: dashboard))),
    );
    for (final label in ['الميزانيات', 'الأهداف', 'الديون']) {
      expect(find.text(label), findsOneWidget);
    }
    final alert = find.text('متأخر: دين واحد');
    expect(
      tester.widget<Text>(alert).style?.color,
      tester.element(alert).tone(NasehColors.danger500),
    );
  });

  for (final (label, page) in [
    ('الميزانيات', BudgetsScreen),
    ('الأهداف', GoalsScreen),
    ('الديون', DebtsScreen),
  ]) {
    testWidgets('«$label» on Home opens its page', (tester) async {
      await pumpRealApp(tester);
      final row = find.descendant(
        of: find.byType(FollowUpCard),
        matching: find.text(label),
      );
      await tester.ensureVisible(row);
      await tester.pumpAndSettle();
      await tester.tap(row);
      await tester.pumpAndSettle();
      expect(find.byType(page), findsOneWidget);
    });
  }

  testWidgets('Home keeps its order', (tester) async {
    await pumpRealApp(tester, size: const Size(390, 4000));
    final tops = [
      for (final finder in [
        find.byType(HomeAccounts),
        find.byType(SafeToSpendCard),
        find.text('آخر العمليات'),
        find.byType(UpcomingCard),
        find.byType(FollowUpCard),
        find.byType(TopCategories),
      ])
        tester.getTopLeft(finder).dy,
    ];
    expect(tops, [...tops]..sort());
  });
}
