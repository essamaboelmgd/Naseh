import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/theme/app_theme.dart';
import 'package:naseh/core/widgets/line_chart.dart';
import 'package:naseh/features/finance/data/transaction_filter.dart';
import 'package:naseh/features/finance/data/finance_models.dart';
import 'package:naseh/features/finance/data/wealth_models.dart';
import 'package:naseh/core/network/financial_keys.dart';
import 'package:naseh/features/finance/data/plan_models.dart';
import 'package:naseh/features/plan/application/plan_form.dart';
import 'package:naseh/features/home/presentation/home_shell.dart';

import '../helpers.dart';

void main() {
  testWidgets('record button stays at screen center in RTL', (tester) async {
    usePhoneScreen(tester);
    final semantics = tester.ensureSemantics();
    await tester.pumpWidget(
      testApp(
        Scaffold(
          bottomNavigationBar: NasehBottomNav(
            current: 0,
            onSelect: (_) {},
            onRecord: () {},
          ),
        ),
      ),
    );
    final record = find.bySemanticsLabel('سجّل عملية');
    expect(tester.getCenter(record).dx, closeTo(195, 0.1));
    expect(tester.takeException(), isNull);
    semantics.dispose();
  });

  testWidgets('reversed chart selects earliest right and latest left', (
    tester,
  ) async {
    int? selected;
    await tester.pumpWidget(
      testApp(
        Scaffold(
          body: Center(
            child: LineChart(
              values: const [10, 20, 30],
              color: Colors.green,
              reverse: true,
              onSelected: (index) => selected = index,
            ),
          ),
        ),
      ),
    );
    final rect = tester.getRect(find.byType(LineChart));
    await tester.tapAt(Offset(rect.right - 5, rect.center.dy));
    expect(selected, 0);
    await tester.tapAt(Offset(rect.left + 5, rect.center.dy));
    expect(selected, 2);
  });

  test('date filter uses exclusive end and can be reset', () {
    final from = DateTime(2026, 12, 1);
    final to = DateTime(2026, 12, 20);
    final filter = TransactionFilter(from: from, to: to);
    expect(filter.isActive, isTrue);
    expect(filter.toQuery(page: 1)['from'], from.toUtc().toIso8601String());
    expect(filter.toQuery(page: 1)['to'], to.toUtc().toIso8601String());
    expect(
      filter.copyWith(from: () => null, to: () => null),
      const TransactionFilter(),
    );
  });

  test(
    'custom plan percentages validate and send the exact server contract',
    () {
      const form = PlanForm(
        strategy: PlanStrategy.rule503020,
        savingsPercent: 20,
        emergencyMonths: 3,
        allocation: PlanAllocation(essentials: 40, wants: 30, savings: 30),
        investmentPercent: 25,
      );
      expect(validatePlan(form), isNull);
      expect(toPlanBody(form)['allocation'], {
        'essentials': 40,
        'wants': 30,
        'savings': 30,
      });
      expect(toPlanBody(form)['investmentPercent'], 25);
      expect(
        validatePlan(
          form.copyWith(
            allocation: () =>
                const PlanAllocation(essentials: 50, wants: 40, savings: 30),
          ),
        ),
        isNotNull,
      );
    },
  );

  test('uses the server daily amounts and accepts funds', () {
    final day = DailyTotal.fromJson({
      'date': '2026-12-19',
      'income': 40000,
      'spending': 15000,
      'dayIncome': 10000,
      'daySpending': 15000,
      'dayNet': -5000,
    });
    expect(day.dayIncome, 10000);
    expect(day.daySpending, 15000);
    expect(day.dayNet, -5000);
    expect(HoldingKind.parse('FUND'), HoldingKind.fund);
    expect(isFinancialAction('/holdings/x/yields'), isTrue);
    expect(isFinancialAction('/holdings/x/yields/y/void'), isTrue);
    expect(isFinancialAction('/holdings/x/redeem'), isTrue);
  });

  test('dark field and popup use dark semantic surfaces', () {
    final theme = AppTheme.dark();
    final fill = theme.inputDecorationTheme.fillColor! as WidgetStateColor;
    expect(fill.resolve({}), NasehPalette.dark.soft);
    expect(fill.resolve({WidgetState.focused}), NasehPalette.dark.surface);
    expect(theme.popupMenuTheme.color, NasehPalette.dark.surface);
  });
}
