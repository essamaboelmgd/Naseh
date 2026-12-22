@Tags(['golden'])
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/features/home/presentation/flow_summary.dart';
import 'package:naseh/features/home/presentation/home_hero.dart';

import '../helpers.dart';
import '../home_flow_fixtures.dart';

/// The home overview and its day-by-day chart, in both colour schemes.
/// Regenerate with `flutter test --update-goldens --tags golden`.
void main() {
  Future<void> show(
    WidgetTester tester, {
    required bool dark,
    bool overspent = false,
  }) async {
    tester.view
      ..physicalSize = const Size(390, 1250) * 2
      ..devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    final dashboard = overspent ? overspentDashboard() : flowDashboard();
    await tester.pumpWidget(
      testApp(
        Scaffold(
          body: SingleChildScrollView(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: 16,
              children: [
                HomeHero(name: 'عمر', dashboard: dashboard, streak: 3),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 20),
                  child: FlowSummary(dashboard: dashboard),
                ),
              ],
            ),
          ),
        ),
        dark: dark,
      ),
    );
    await tester.pumpAndSettle();
  }

  Future<void> expectGolden(String name) => expectLater(
    find.byType(MaterialApp),
    matchesGoldenFile('home_flow_$name.png'),
  );

  testWidgets('home flow, light', (tester) async {
    await show(tester, dark: false);
    await expectGolden('light');
  });

  testWidgets('home flow, dark', (tester) async {
    await show(tester, dark: true);
    await expectGolden('dark');
  });

  testWidgets('home flow with a negative net', (tester) async {
    await show(tester, dark: false, overspent: true);
    await expectGolden('negative');
  });
}
