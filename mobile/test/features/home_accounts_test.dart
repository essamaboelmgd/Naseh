import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/features/finance/data/finance_models.dart';
import 'package:naseh/features/home/presentation/home_accounts.dart';

import '../helpers.dart';

void main() {
  testWidgets('a single account starts at the right edge in Arabic', (
    tester,
  ) async {
    usePhoneScreen(tester);
    const account = Account(
      id: 'cib',
      name: 'CIB',
      kind: AccountKind.bank,
      institution: null,
      last4: null,
      currency: 'EGP',
      balance: 250000,
      openingBalance: 250000,
      creditLimit: null,
      statementDay: null,
      dueDay: null,
      minPaymentPercent: null,
      archived: false,
      excludeFromTotal: false,
    );
    await tester.pumpWidget(
      testApp(const Scaffold(body: HomeAccounts(accounts: [account]))),
    );
    await tester.pumpAndSettle();

    final screen = tester.getSize(find.byType(HomeAccounts)).width;
    expect(tester.getRect(find.text('CIB')).right, greaterThan(screen * 0.8));
  });
}
