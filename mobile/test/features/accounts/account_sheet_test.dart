import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/features/accounts/application/account_form.dart';
import 'package:naseh/features/accounts/presentation/account_sheet.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/capture/presentation/bank_sms_scan.dart';
import 'package:naseh/features/capture/presentation/sms_permission_help.dart';
import 'package:naseh/features/finance/data/finance_models.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';

import '../../finance_fixtures.dart';
import '../../helpers.dart';

class _Finance extends FakeFinance {
  final createdBodies = <Json>[];
  final updatedBodies = <Json>[];

  @override
  Future<Account> createAccount(Json body) async {
    createdBodies.add(body);
    return Account.fromJson(accountJson());
  }

  @override
  Future<Account> updateAccount(String id, Json body) async {
    updatedBodies.add(body);
    return Account.fromJson(accountJson());
  }
}

Future<_Finance> _open(
  WidgetTester tester, {
  Account? editing,
  bool dark = false,
}) async {
  usePhoneScreen(tester);
  final finance = _Finance();
  await tester.pumpWidget(
    testApp(
      Scaffold(body: AccountSheet(editing: editing)),
      dark: dark,
      overrides: [
        meProvider.overrideWithValue(testMe()),
        financeRepositoryProvider.overrideWithValue(finance),
      ],
    ),
  );
  await tester.pumpAndSettle();
  return finance;
}

void main() {
  test('editing a non-wallet account keeps a link set elsewhere', () {
    const form = AccountForm(
      kind: AccountKind.bank,
      name: 'بنك',
      linkedAccountId: 'main',
    );
    expect(toUpdateAccountBody(form).containsKey('linkedAccountId'), isFalse);
  });

  test('editing a wallet sends its link, null clears it', () {
    const linked = AccountForm(
      kind: AccountKind.wallet,
      linkedAccountId: 'main',
    );
    const unlinked = AccountForm(kind: AccountKind.wallet);
    expect(toUpdateAccountBody(linked)['linkedAccountId'], 'main');
    expect(
      toUpdateAccountBody(unlinked).containsKey('linkedAccountId'),
      isTrue,
    );
    expect(toUpdateAccountBody(unlinked)['linkedAccountId'], isNull);
  });

  testWidgets('a new account asks only for type, name and balance', (
    tester,
  ) async {
    await _open(tester);

    expect(find.byType(TextField), findsNWidgets(2));
    expect(find.text('تفاصيل أكتر'), findsOneWidget);
    expect(find.text('آخر 4 أرقام'), findsNothing);
    expect(find.text('العملة'), findsNothing);
  });

  testWidgets('saving needs only the name and balance', (tester) async {
    final finance = await _open(tester);

    await tester.enterText(find.byType(TextField).first, 'حساب المرتب');
    await tester.enterText(find.byType(TextField).last, '1500');
    await tester.tap(find.text('ضيف الحساب'));
    await tester.pumpAndSettle();

    expect(finance.createdBodies, hasLength(1));
    expect(finance.createdBodies.single['name'], 'حساب المرتب');
    expect(finance.createdBodies.single['openingBalance'], 150000);
    expect(
      finance.createdBodies.single.containsKey('linkedAccountId'),
      isFalse,
    );
  });

  testWidgets('the expander reveals the optional fields', (tester) async {
    await _open(tester);

    await tester.tap(find.text('تفاصيل أكتر'));
    await tester.pumpAndSettle();

    expect(find.text('آخر 4 أرقام'), findsOneWidget);
    expect(find.text('العملة'), findsOneWidget);
  });

  testWidgets('editing an account with details opens the expander', (
    tester,
  ) async {
    await _open(tester, editing: Account.fromJson(accountJson(last4: '4821')));

    expect(find.text('آخر 4 أرقام'), findsOneWidget);
  });

  testWidgets('a wallet offers a linked account picker in the details', (
    tester,
  ) async {
    usePhoneScreen(tester);
    final finance = _Finance();
    await tester.pumpWidget(
      testApp(
        const Scaffold(body: AccountSheet()),
        overrides: [
          meProvider.overrideWithValue(testMe()),
          financeRepositoryProvider.overrideWithValue(finance),
        ],
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('تفاصيل أكتر'));
    await tester.pumpAndSettle();
    expect(find.text('مربوط بحساب'), findsNothing);

    await tester.tap(find.text('محفظة إلكترونية'));
    await tester.pumpAndSettle();

    expect(find.text('مربوط بحساب'), findsOneWidget);
  });

  testWidgets('denied SMS permission shows the restricted settings steps', (
    tester,
  ) async {
    usePhoneScreen(tester);
    var opened = 0;
    await tester.pumpWidget(
      testApp(
        BankSmsScanScreen(
          scan: (_) async => throw PlatformException(code: 'permission_denied'),
          openSettings: () async {
            opened++;
            return true;
          },
        ),
        overrides: [financeRepositoryProvider.overrideWithValue(FakeFinance())],
      ),
    );
    await tester.pumpAndSettle();
    expect(find.byType(SmsPermissionHelp), findsNothing);

    await tester.enterText(find.byType(TextField), 'CIB');
    await tester.tap(find.text('افحص رسائل المرسل'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('وافق وافحص'));
    await tester.pumpAndSettle();

    expect(find.byType(SmsPermissionHelp), findsOneWidget);
    for (final step in smsPermissionSteps) {
      expect(find.text(step), findsOneWidget);
    }
    await tester.tap(find.text('افتح إعدادات التطبيق'));
    expect(opened, 1);
  });
}
