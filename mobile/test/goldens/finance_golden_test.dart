@Tags(['golden'])
library;

import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/features/accounts/presentation/accounts_screen.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/home/presentation/home_screen.dart';
import 'package:naseh/features/record/presentation/record_sheet.dart';
import 'package:naseh/features/transactions/presentation/transactions_screen.dart';

import '../finance_fixtures.dart';
import '../helpers.dart';

/// Phone-sized renders of the phase 2 screens, with the same sample data each run.
/// Regenerate with `flutter test --update-goldens --tags golden`.
void main() {
  final day = DateTime(2026, 12, 14, 18);

  Future<void> show(WidgetTester tester, Widget screen) async {
    usePhoneScreen(tester);
    await tester.pumpWidget(
      testApp(
        screen,
        overrides: [
          meProvider.overrideWithValue(testMe()),
          financeRepositoryProvider.overrideWithValue(
            FakeFinance(transactions: sampleTransactions(now: day)),
          ),
        ],
      ),
    );
    await tester.pumpAndSettle();
  }

  testWidgets('home with data', (tester) async {
    await show(tester, const HomeScreen());
    await expectLater(
      find.byType(HomeScreen),
      matchesGoldenFile('home_data.png'),
    );
  });

  testWidgets('transactions', (tester) async {
    await show(tester, TransactionsScreen(clock: () => day));
    await expectLater(
      find.byType(TransactionsScreen),
      matchesGoldenFile('transactions.png'),
    );
  });

  testWidgets('accounts', (tester) async {
    await show(tester, const AccountsScreen());
    await expectLater(
      find.byType(AccountsScreen),
      matchesGoldenFile('accounts.png'),
    );
  });

  testWidgets('record sheet', (tester) async {
    await show(tester, Scaffold(body: RecordSheet(now: DateTime(2026, 1, 15))));
    await expectLater(
      find.byType(RecordSheet),
      matchesGoldenFile('record_sheet.png'),
    );
  });
}
