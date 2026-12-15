import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/features/accounts/presentation/account_card.dart';
import 'package:naseh/features/accounts/presentation/accounts_screen.dart';
import 'package:naseh/features/finance/data/finance_models.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';

import '../finance_fixtures.dart';
import '../helpers.dart';

void main() {
  testWidgets('groups accounts by kind and styles the credit card', (
    tester,
  ) async {
    usePhoneScreen(tester);
    await tester.pumpWidget(
      testApp(
        const AccountsScreen(),
        overrides: [financeRepositoryProvider.overrideWithValue(FakeFinance())],
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('بنوك'), findsOneWidget);
    expect(find.text('كاش'), findsWidgets);
    expect(find.text('ائتمان'), findsWidgets);
    expect(find.byType(AccountCard), findsNWidgets(3));
    expect(find.text('كارت CIB'), findsOneWidget);
    expect(find.text('*** 4821'), findsOneWidget);
    expect(find.text('مستخدم 12,000 من 50,000'), findsOneWidget);
  });

  testWidgets('a credit card without a limit shows no usage bar', (
    tester,
  ) async {
    usePhoneScreen(tester);
    final card = Account.fromJson(
      accountJson(kind: 'CREDIT_CARD', balance: -5000),
    );
    await tester.pumpWidget(
      testApp(Scaffold(body: AccountCard(account: card))),
    );

    expect(find.textContaining('مستخدم'), findsNothing);
  });

  testWidgets('invites the user to add a first account', (tester) async {
    usePhoneScreen(tester);
    await tester.pumpWidget(
      testApp(
        const AccountsScreen(),
        overrides: [
          financeRepositoryProvider.overrideWithValue(
            FakeFinance(accounts: const []),
          ),
        ],
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('ضيف أول حساب'), findsOneWidget);
    expect(find.byType(AccountCard), findsNothing);
  });
}
