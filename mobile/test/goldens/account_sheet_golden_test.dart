@Tags(['golden'])
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/features/accounts/presentation/account_sheet.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/finance/data/finance_models.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';

import '../design_fixtures.dart';
import '../finance_fixtures.dart';
import '../helpers.dart';

/// The quick-add account sheet and the edit sheet with its details open.
/// Regenerate with `flutter test --update-goldens --tags golden`.
void main() {
  Future<void> open(
    WidgetTester tester, {
    Account? editing,
    bool dark = false,
  }) async {
    usePhoneScreen(tester);
    await tester.pumpWidget(
      testApp(
        Scaffold(body: AccountSheet(editing: editing)),
        dark: dark,
        overrides: [
          meProvider.overrideWithValue(testMe()),
          financeRepositoryProvider.overrideWithValue(FakeFinance()),
        ],
      ),
    );
    await tester.pumpAndSettle();
  }

  for (final dark in [false, true]) {
    final mode = dark ? 'dark' : 'light';

    testWidgets('account sheet quick add $mode', (tester) async {
      await open(tester, dark: dark);
      await expectLater(
        find.byType(MaterialApp),
        matchesGoldenFile('account_sheet_quick_$mode.png'),
      );
    });

    testWidgets('account sheet edit details $mode', (tester) async {
      await open(tester, editing: Account.fromJson(designBank), dark: dark);
      await expectLater(
        find.byType(MaterialApp),
        matchesGoldenFile('account_sheet_edit_$mode.png'),
      );
    });
  }
}
