import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/features/accounts/application/account_form.dart';
import 'package:naseh/features/auth/presentation/setup_screen.dart';
import 'package:naseh/features/finance/data/finance_models.dart';

void main() {
  test('setup restart recognises an already created bank account', () {
    const form = AccountForm(
      kind: AccountKind.bank,
      institution: 'CIB',
      name: 'CIB',
      currency: 'EGP',
      openingBalance: '5000',
    );
    final existing = Account.fromJson({
      'id': 'account-1',
      'name': 'cib',
      'kind': 'BANK',
      'institution': 'CIB',
      'currency': 'EGP',
      'balance': 500000,
      'openingBalance': 500000,
      'excludeFromTotal': false,
      'archived': false,
    });
    expect(setupAccountExists([existing], form), isTrue);
    expect(
      setupAccountExists(
        [existing],
        const AccountForm(
          kind: AccountKind.bank,
          institution: 'ADIB',
          name: 'CIB',
        ),
      ),
      isFalse,
    );
  });
}
