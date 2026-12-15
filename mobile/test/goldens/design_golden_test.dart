@Tags(['golden'])
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/features/accounts/presentation/account_detail_screen.dart';
import 'package:naseh/features/accounts/presentation/accounts_screen.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/home/presentation/home_screen.dart';
import 'package:naseh/features/home/presentation/home_shell.dart';
import 'package:naseh/features/record/presentation/record_sheet.dart';
import 'package:naseh/features/record/presentation/transfer_screen.dart';
import 'package:naseh/features/transactions/presentation/transaction_detail_screen.dart';
import 'package:naseh/features/transactions/presentation/transactions_screen.dart';

import '../design_fixtures.dart';
import '../finance_fixtures.dart';
import '../helpers.dart';

/// The screens that have a Figma frame, with content shaped like the frame's.
/// Regenerate with `flutter test --update-goldens --tags golden`.
void main() {
  Future<void> show(
    WidgetTester tester,
    Widget screen, {
    FakeFinance? finance,
    int? tab,
    bool pushed = false,
  }) async {
    usePhoneScreen(tester);
    const statusBar = FakeViewPadding(top: 43 * 2);
    tester.view
      ..padding = statusBar
      ..viewPadding = statusBar;
    final page = pushed
        ? _Pushed(screen)
        : tab == null
        ? screen
        : Scaffold(
            extendBody: true,
            body: screen,
            bottomNavigationBar: NasehBottomNav(
              current: tab,
              onSelect: (_) {},
              onRecord: () {},
            ),
          );
    await tester.pumpWidget(
      testApp(
        page,
        overrides: [
          meProvider.overrideWithValue(testMe(name: 'عمر')),
          financeRepositoryProvider.overrideWithValue(
            finance ?? DesignFinance(),
          ),
        ],
      ),
    );
    await tester.pumpAndSettle();
  }

  Future<void> expectGolden(String name) => expectLater(
    find.byType(MaterialApp),
    matchesGoldenFile('design_$name.png'),
  );

  testWidgets('B1 home', (tester) async {
    await show(tester, const HomeScreen(), finance: DesignFinance(), tab: 0);
    await expectGolden('b1_home');
  });

  testWidgets('B2 transactions', (tester) async {
    await show(tester, TransactionsScreen(clock: () => designDay), tab: 1);
    await expectGolden('b2_transactions');
  });

  testWidgets('B3 transaction detail', (tester) async {
    await show(tester, const TransactionDetailScreen(id: 'tx-1'), pushed: true);
    await expectGolden('b3_transaction_detail');
  });

  testWidgets('B4 record sheet', (tester) async {
    await show(
      tester,
      Builder(
        builder: (context) => Scaffold(
          body: TextButton(
            onPressed: () => showRecordSheet(
              context,
              accountId: 'acc-insta',
              amount: 18500,
              now: DateTime(2026, 12, 14, 14, 40),
            ),
            child: const SizedBox.expand(),
          ),
        ),
      ),
    );
    await tester.tap(find.byType(TextButton));
    await tester.pumpAndSettle();
    await tester.tap(find.text('أكل'));
    FocusManager.instance.primaryFocus?.unfocus();
    await tester.pumpAndSettle();
    await expectGolden('b4_record');
  });

  testWidgets('B5 transfer', (tester) async {
    await show(
      tester,
      TransferScreen(
        fromId: 'acc-insta',
        toId: 'acc-bank',
        amount: 200000,
        now: designDay,
      ),
      pushed: true,
    );
    tester
        .state<EditableTextState>(find.byType(EditableText).first)
        .widget
        .focusNode
        .requestFocus();
    await tester.pump(const Duration(seconds: 1));
    await tester.pumpAndSettle();
    await expectGolden('b5_transfer');
  });

  testWidgets('B6 accounts', (tester) async {
    await show(tester, const AccountsScreen(), tab: 0);
    await expectGolden('b6_accounts');
  });

  testWidgets('B7 account detail', (tester) async {
    await show(
      tester,
      AccountDetailScreen(id: 'acc-bank', clock: () => designDay),
      pushed: true,
    );
    await expectGolden('b7_account_detail');
  });
}

/// Opens [screen] above another page, so it shows its back button.
class _Pushed extends StatelessWidget {
  const _Pushed(this.screen);

  final Widget screen;

  @override
  Widget build(BuildContext context) {
    return Navigator(
      onGenerateInitialRoutes: (_, _) => [
        MaterialPageRoute<void>(builder: (_) => const SizedBox()),
        MaterialPageRoute<void>(builder: (_) => screen),
      ],
    );
  }
}
