@Tags(['golden'])
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/features/accounts/presentation/account_detail_screen.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/budgets/presentation/budget_detail_screen.dart';
import 'package:naseh/features/budgets/presentation/budgets_screen.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/recurring/presentation/obligations_screen.dart';
import 'package:naseh/features/recurring/presentation/recurring_detail_screen.dart';

import '../finance_fixtures.dart';
import '../helpers.dart';
import '../planning_fixtures.dart';

/// Phone-sized renders of the phase 3 screens, with the same sample data each run.
/// Regenerate with `flutter test --update-goldens --tags golden`.
void main() {
  Future<void> show(WidgetTester tester, Widget screen) async {
    usePhoneScreen(tester);
    await tester.pumpWidget(
      testApp(
        screen,
        overrides: [
          meProvider.overrideWithValue(testMe()),
          financeRepositoryProvider.overrideWithValue(
            FakeFinance(suggestions: [suggestionJson()]),
          ),
        ],
      ),
    );
    await tester.pumpAndSettle();
  }

  testWidgets('budgets', (tester) async {
    await show(tester, const BudgetsScreen());
    await expectLater(
      find.byType(BudgetsScreen),
      matchesGoldenFile('budgets.png'),
    );
  });

  testWidgets('budget detail', (tester) async {
    await show(tester, const BudgetDetailScreen(id: 'bud-transport'));
    await expectLater(
      find.byType(BudgetDetailScreen),
      matchesGoldenFile('budget_detail.png'),
    );
  });

  testWidgets('recurring payments', (tester) async {
    await show(
      tester,
      ObligationsScreen(clock: () => DateTime(2026, 12, 15, 12)),
    );
    await expectLater(
      find.byType(ObligationsScreen),
      matchesGoldenFile('recurring.png'),
    );
  });

  testWidgets('recurring installment detail', (tester) async {
    await show(tester, const RecurringDetailScreen(id: 'rec-phone'));
    await expectLater(
      find.byType(RecurringDetailScreen),
      matchesGoldenFile('recurring_detail.png'),
    );
  });

  testWidgets('credit card account detail', (tester) async {
    await show(tester, const AccountDetailScreen(id: 'acc-card'));
    await expectLater(
      find.byType(AccountDetailScreen),
      matchesGoldenFile('card_detail.png'),
    );
  });
}
