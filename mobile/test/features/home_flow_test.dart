import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/widgets/line_chart.dart';
import 'package:naseh/features/home/presentation/daily_flow_card.dart';
import 'package:naseh/features/home/presentation/flow_colors.dart';
import 'package:naseh/features/home/presentation/flow_summary.dart';
import 'package:naseh/features/home/presentation/home_hero.dart';

import '../helpers.dart';
import '../home_flow_fixtures.dart';

void main() {
  Future<void> pump(
    WidgetTester tester,
    Widget child, {
    bool dark = false,
  }) async {
    usePhoneScreen(tester);
    await tester.pumpWidget(
      testApp(
        Scaffold(body: SingleChildScrollView(child: child)),
        dark: dark,
      ),
    );
    await tester.pumpAndSettle();
  }

  testWidgets('the overview shows net with income and spending beside it', (
    tester,
  ) async {
    await pump(tester, HomeHero(name: 'عمر', dashboard: flowDashboard()));
    expect(find.text('صافي الشهر ده'), findsOneWidget);
    expect(find.text('456'), findsOneWidget);
    expect(find.textContaining('500'), findsOneWidget);
    expect(find.textContaining('44'), findsWidgets);
  });

  testWidgets('summary cards carry an arrow with each colour', (tester) async {
    await pump(tester, FlowSummary(dashboard: flowDashboard()));
    final colors = FlowColors.of(tester.element(find.byType(FlowSummary)));
    for (final key in ['net-card', 'income-card', 'spending-card']) {
      expect(find.byKey(ValueKey(key)), findsOneWidget);
    }
    final net = tester.widget<Text>(
      find.descendant(
        of: find.byKey(const ValueKey('net-card')),
        matching: find.textContaining('456'),
      ),
    );
    expect(net.style?.color, colors.income);
    final spending = tester.widget<Text>(
      find.descendant(
        of: find.byKey(const ValueKey('spending-card')),
        matching: find.textContaining('44'),
      ),
    );
    expect(spending.style?.color, colors.spending);
  });

  testWidgets('a negative net is red', (tester) async {
    await pump(tester, FlowSummary(dashboard: overspentDashboard()));
    final colors = FlowColors.of(tester.element(find.byType(FlowSummary)));
    final net = tester.widget<Text>(
      find.descendant(
        of: find.byKey(const ValueKey('net-card')),
        matching: find.textContaining('150'),
      ),
    );
    expect(net.style?.color, colors.spending);
    expect(net.data, startsWith('−'));
  });

  testWidgets('tapping the chart shows that day and time runs left to right', (
    tester,
  ) async {
    await pump(tester, DailyFlowCard(dashboard: flowDashboard()));
    expect(find.textContaining('+ 500'), findsNothing);
    final chart = find.byWidgetPredicate(
      (widget) =>
          widget is CustomPaint &&
          widget.painter.runtimeType.toString() == '_FlowPainter',
    );
    final box = tester.getRect(chart);
    final firstTouch = await tester.startGesture(
      Offset(box.left + 9, box.center.dy),
    );
    await tester.pump();
    expect(find.textContaining('+ 500'), findsOneWidget);
    await firstTouch.up();
    await tester.pump();
    expect(find.textContaining('+ 500'), findsNothing);
    final secondTouch = await tester.startGesture(
      Offset(box.left + box.width * 0.5, box.center.dy),
    );
    await tester.pump();
    expect(find.textContaining('+ 500'), findsNothing);
    await secondTouch.up();
    await tester.pump();
    final axis = tester.widgetList<Text>(
      find.descendant(
        of: find.byType(DailyFlowCard),
        matching: find.byType(Text),
      ),
    );
    expect(axis, isNotEmpty);
    final first = tester.getTopLeft(find.text('1 ديسمبر'));
    final last = tester.getTopLeft(find.text('8 ديسمبر'));
    expect(first.dx, lessThan(last.dx));
  });

  testWidgets('tapping the hero chart shows that day in a popup on the chart', (
    tester,
  ) async {
    await pump(tester, HomeHero(name: 'عمر', dashboard: flowDashboard()));
    expect(find.text('صافي اليوم'), findsNothing);
    final box = tester.getRect(find.byType(LineChart));
    final touch = await tester.startGesture(
      Offset(box.left + 9, box.center.dy),
    );
    await tester.pump();
    final net = find.text('صافي اليوم');
    expect(net, findsOneWidget);
    final popup = tester.getRect(
      find.ancestor(of: net, matching: find.byType(Container)).first,
    );
    expect(popup.overlaps(box.inflate(40)), isTrue);
    expect(popup.left, greaterThanOrEqualTo(box.left - 0.5));
    expect(popup.right, lessThanOrEqualTo(box.right + 0.5));
    await touch.up();
    await tester.pump();
    expect(net, findsNothing);
  });

  test('day figures fall back to running totals for an older server', () {
    final flows = dayFlows(flowDashboard().daily);
    expect(flows.first.net, 50000);
    expect(flows[3].spending, 1500);
  });
}
