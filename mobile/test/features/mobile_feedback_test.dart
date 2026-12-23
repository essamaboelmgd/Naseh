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

  testWidgets('a vertical swipe on the chart scrolls the page', (tester) async {
    usePhoneScreen(tester);
    final controller = ScrollController();
    addTearDown(controller.dispose);
    await tester.pumpWidget(
      testApp(
        Scaffold(
          body: ListView(
            controller: controller,
            children: [
              const SizedBox(height: 100),
              LineChart(
                values: const [10, 20, 30],
                color: Colors.green,
                onSelected: (_) {},
              ),
              const SizedBox(height: 1400),
            ],
          ),
        ),
      ),
    );
    final center = tester.getCenter(find.byType(LineChart));
    final touch = await tester.startGesture(center);
    await touch.moveBy(const Offset(0, -180));
    await tester.pumpAndSettle();
    expect(controller.offset, greaterThan(0));
    await touch.up();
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

  test('custom plan percentages report the gap and send all five parts', () {
    const draft = SplitDraft({
      BucketKey.essentials: 40,
      BucketKey.wants: 30,
      BucketKey.savings: 10,
      BucketKey.investments: 10,
      BucketKey.debts: 0,
    });
    expect(draft.state, ShareState.short);
    expect(draft.gap, 10);
    final filled = draft.fillWith(BucketKey.savings);
    expect(filled.state, ShareState.complete);
    expect(customSplitBody(filled)['allocation'], {
      'essentials': 40,
      'wants': 30,
      'savings': 20,
      'investments': 10,
      'debts': 0,
    });
    expect(draft.set(BucketKey.wants, 50).state, ShareState.over);
    expect(toPlanBody(const PlanForm(emergencyMonths: 4)), {
      'emergencyMonths': 4,
      'expectedIncome': null,
    });
  });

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
