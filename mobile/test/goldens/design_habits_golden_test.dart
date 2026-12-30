@Tags(['golden'])
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/features/habits/data/habits_repository.dart';
import 'package:naseh/features/habits/presentation/habit_details_screen.dart';
import 'package:naseh/features/habits/presentation/habits_screen.dart';

import '../features/habits/habits_fixture.dart';
import '../helpers.dart';

/// Regenerate with `flutter test --update-goldens test/goldens/design_habits_golden_test.dart`.
void main() {
  Future<void> show(
    WidgetTester tester, {
    Widget screen = const HabitsScreen(),
    bool dark = false,
    bool empty = false,
    double height = 844,
  }) async {
    usePhoneScreen(tester);
    tester.view.physicalSize = Size(390, height) * 2;
    const statusBar = FakeViewPadding(top: 43 * 2);
    tester.view
      ..padding = statusBar
      ..viewPadding = statusBar;
    final api = HabitsTestApi();
    if (empty) api.habits.clear();
    await tester.pumpWidget(
      testApp(
        screen,
        dark: dark,
        overrides: [
          habitsRepositoryProvider.overrideWithValue(HabitsRepository(api)),
        ],
      ),
    );
    await tester.pumpAndSettle();
  }

  Future<void> expectGolden(String name) => expectLater(
    find.byType(MaterialApp),
    matchesGoldenFile('design_habits_$name.png'),
  );

  testWidgets('light', (tester) async {
    await show(tester);
    await expectGolden('light');
  });

  testWidgets('dark', (tester) async {
    await show(tester, dark: true);
    await expectGolden('dark');
  });

  testWidgets('whole page', (tester) async {
    await show(tester, height: 1500);
    await expectGolden('full');
  });

  testWidgets('empty', (tester) async {
    await show(tester, empty: true, height: 960);
    await expectGolden('empty');
  });

  testWidgets('form', (tester) async {
    await show(tester);
    await tester.tap(find.byTooltip('عادة جديدة'));
    await tester.pumpAndSettle();
    await expectGolden('form');
  });

  testWidgets('details', (tester) async {
    await show(tester, screen: const HabitDetailsScreen(id: 'quran'));
    await expectGolden('details');
  });
}
