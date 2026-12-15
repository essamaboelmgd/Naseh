@Tags(['golden'])
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/debts/presentation/debt_detail_screen.dart';
import 'package:naseh/features/debts/presentation/statement_screen.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/planning/presentation/planning_screen.dart';
import 'package:naseh/features/splits/presentation/split_builder_screen.dart';
import 'package:naseh/features/splits/presentation/split_detail_screen.dart';

import '../finance_fixtures.dart';
import '../helpers.dart';

/// Phone-sized renders of the phase 4 screens, with the same sample data each run.
/// Regenerate with `flutter test --update-goldens --tags golden`.
void main() {
  Future<void> show(WidgetTester tester, Widget screen) async {
    usePhoneScreen(tester);
    await tester.pumpWidget(
      testApp(
        screen,
        overrides: [
          meProvider.overrideWithValue(testMe()),
          financeRepositoryProvider.overrideWithValue(FakeFinance()),
        ],
      ),
    );
    await tester.pumpAndSettle();
  }

  testWidgets('debts tab', (tester) async {
    await show(tester, const PlanningScreen());
    await tester.tap(find.text('الديون'));
    await tester.pumpAndSettle();
    await expectLater(
      find.byType(PlanningScreen),
      matchesGoldenFile('debts.png'),
    );
  });

  testWidgets('debt detail', (tester) async {
    await show(tester, const DebtDetailScreen(id: 'debt-2'));
    await expectLater(
      find.byType(DebtDetailScreen),
      matchesGoldenFile('debt_detail.png'),
    );
  });

  testWidgets('person statement', (tester) async {
    await show(tester, const StatementScreen(id: 'per-ali'));
    await expectLater(
      find.byType(StatementScreen),
      matchesGoldenFile('statement.png'),
    );
  });

  testWidgets('split builder', (tester) async {
    await show(tester, const SplitBuilderScreen());
    await tester.tap(find.text('بالأصناف'));
    await tester.pumpAndSettle();
    await expectLater(
      find.byType(SplitBuilderScreen),
      matchesGoldenFile('split_builder.png'),
    );
  });

  testWidgets('split detail', (tester) async {
    await show(tester, const SplitDetailScreen(id: 'split-1'));
    await expectLater(
      find.byType(SplitDetailScreen),
      matchesGoldenFile('split_detail.png'),
    );
  });
}
