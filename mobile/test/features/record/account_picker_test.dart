import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/widgets/naseh_select_field.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/record/presentation/account_picker.dart';
import 'package:naseh/features/record/presentation/record_fields.dart';

import '../../finance_fixtures.dart';
import '../../helpers.dart';

void main() {
  testWidgets('searches accounts, checks the current one and returns the tap', (
    tester,
  ) async {
    String? picked;
    await tester.pumpWidget(
      testApp(
        Scaffold(
          body: Builder(
            builder: (context) => TextButton(
              onPressed: () async => picked = await showAccountPicker(
                context,
                title: 'من أنهي حساب',
                selectedId: 'a0',
                choices: [
                  for (var i = 0; i < 9; i++)
                    AccountChoice(id: 'a$i', name: 'حساب $i', currency: 'EGP'),
                  const AccountChoice(
                    id: 'bank',
                    name: 'أهلي',
                    currency: 'EGP',
                    balance: 100000,
                  ),
                ],
              ),
              child: const Text('open'),
            ),
          ),
        ),
        overrides: [financeRepositoryProvider.overrideWithValue(FakeFinance())],
      ),
    );
    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();
    expect(
      tester.widget<SelectRow>(find.byType(SelectRow).first).selected,
      isTrue,
    );

    await tester.enterText(find.byType(TextField), 'اهلي');
    await tester.pumpAndSettle();
    expect(find.text('••••'), findsOneWidget);
    await tester.tap(find.text('أهلي'));
    await tester.pumpAndSettle();
    expect(picked, 'bank');
  });
}
