import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/widgets/line_chart.dart';
import 'package:naseh/features/home/presentation/hero_parts.dart';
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

  testWidgets('a negative net keeps its minus sign', (tester) async {
    await pump(tester, HomeHero(name: 'عمر', dashboard: overspentDashboard()));
    expect(find.text('−150'), findsOneWidget);
  });

  testWidgets('every pill switches the figure in place', (tester) async {
    await pump(tester, HomeHero(name: 'عمر', dashboard: flowDashboard()));
    final tabs = tester.widget<HeroTabRow>(find.byType(HeroTabRow)).tabs;
    expect(
      [for (final tab in tabs) tab.label],
      ['نظرة عامة', 'الصرف', 'الدخل'],
    );

    await tester.tap(find.text('الصرف'));
    await tester.pump();
    expect(find.text('صرفك الشهر ده'), findsOneWidget);
    await tester.tap(find.text('الدخل'));
    await tester.pump();
    expect(find.text('دخلك الشهر ده'), findsOneWidget);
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
}
