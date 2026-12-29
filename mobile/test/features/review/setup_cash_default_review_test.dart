import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/features/auth/presentation/setup/accounts_step.dart';
import 'package:naseh/features/finance/data/finance_models.dart';

void main() {
  test('cash is the first default account choice ahead of institutions', () {
    const bank = Institution(
      code: 'CIB',
      name: 'CIB',
      kind: AccountKind.bank,
      currency: 'EGP',
    );

    final choices = choicesFor([bank]);

    expect(choices.first.key, 'cash');
    expect(choices.first.kind, AccountKind.cash);
    expect(choices.skip(1).map((choice) => choice.key).toList(), ['CIB']);
  });
}
