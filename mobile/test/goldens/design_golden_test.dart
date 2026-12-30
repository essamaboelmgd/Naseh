@Tags(['golden'])
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/features/accounts/presentation/account_detail_screen.dart';
import 'package:naseh/features/accounts/presentation/accounts_screen.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/budgets/presentation/budget_detail_screen.dart';
import 'package:naseh/features/budgets/presentation/budgets_screen.dart';
import 'package:naseh/features/debts/presentation/debts_screen.dart';
import 'package:naseh/features/debts/presentation/person_screen.dart';
import 'package:naseh/features/debts/presentation/statement_screen.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/finance/data/planning_models.dart';
import 'package:naseh/features/home/presentation/home_screen.dart';
import 'package:naseh/features/home/presentation/home_shell.dart';
import 'package:naseh/features/record/presentation/record_sheet.dart';
import 'package:naseh/features/splits/presentation/split_detail_screen.dart';
import 'package:naseh/features/settings/presentation/settings_screen.dart';
import 'package:naseh/features/auth/data/auth_models.dart';
import 'package:naseh/core/storage/secure_store.dart';
import 'package:naseh/features/lock/data/biometrics.dart';
import 'package:naseh/features/lock/data/pin_hasher.dart';
import 'package:naseh/features/lock/data/pin_store.dart';
import 'package:naseh/features/subscription/data/subscription_models.dart';
import 'package:naseh/features/subscription/data/subscription_repository.dart';
import 'package:naseh/features/subscription/presentation/subscription_screen.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:naseh/features/record/presentation/transfer_screen.dart';
import 'package:naseh/features/recurring/application/recurring_form.dart';
import 'package:naseh/features/recurring/presentation/obligations_screen.dart';
import 'package:naseh/features/recurring/presentation/recurring_form_screen.dart';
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
    Me? me,
    List<Override> overrides = const [],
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
          meProvider.overrideWithValue(me ?? testMe(name: 'عمر')),
          financeRepositoryProvider.overrideWithValue(
            finance ?? DesignFinance(),
          ),
          ...overrides,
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

  testWidgets('C1 budgets', (tester) async {
    await show(
      tester,
      const BudgetsScreen(),
      finance: DesignFinance(budgets: designMonthBudgets()),
      tab: 2,
    );
    await expectGolden('c1_budgets');
  });

  testWidgets('C2 budget detail', (tester) async {
    await show(
      tester,
      const BudgetDetailScreen(id: 'bud-food'),
      finance: DesignFinance(budgets: designMonthBudgets()),
      pushed: true,
    );
    await expectGolden('c2_budget_detail');
  });

  testWidgets('C6 obligations', (tester) async {
    await show(
      tester,
      ObligationsScreen(clock: () => designDay),
      finance: DesignFinance(recurring: designRecurring()),
      tab: 2,
    );
    await expectGolden('c6_obligations');
  });

  testWidgets('C7 add obligation', (tester) async {
    await show(
      tester,
      RecurringFormScreen(
        prefill: RecurringForm(
          kind: RecurringKind.subscription,
          amount: '240',
          accountId: 'acc-bank',
          nextDueDate: DateTime(2026, 12, 19),
        ),
      ),
      pushed: true,
    );
    tester
        .state<EditableTextState>(find.byType(EditableText).at(1))
        .widget
        .focusNode
        .requestFocus();
    await tester.pump(const Duration(seconds: 1));
    await tester.pumpAndSettle();
    await expectGolden('c7_add_obligation');
  });

  testWidgets('D1 debts and people', (tester) async {
    await show(tester, const DebtsScreen(), tab: 0);
    await expectGolden('d1_debts');
  });

  testWidgets('D2 person', (tester) async {
    await show(tester, const PersonScreen(id: 'per-ahmed'), pushed: true);
    await expectGolden('d2_person');
  });

  testWidgets('D3 statement', (tester) async {
    await show(tester, const StatementScreen(id: 'per-ahmed'), pushed: true);
    await expectGolden('d3_statement');
  });

  testWidgets('D7 credit card', (tester) async {
    await show(
      tester,
      AccountDetailScreen(id: 'acc-card', clock: () => designDay),
      pushed: true,
    );
    await expectGolden('d7_credit_card');
  });
  testWidgets('F4 split the bill', (tester) async {
    await show(tester, const SplitDetailScreen(id: 'split-1'), pushed: true);
    await expectGolden('f4_split');
  });
  testWidgets('F6 settings', (tester) async {
    final storage = MemorySecureStore()..values['naseh.biometric'] = '1';
    await show(
      tester,
      const SettingsScreen(),
      pushed: true,
      me: testMe(
        name: 'عصام',
        subscription: const Subscription(
          planCode: PlanCode.premium,
          planName: 'بريميوم',
          planNameEn: 'Premium',
          status: SubscriptionStatus.active,
          currentPeriodEnd: null,
          cancelAtPeriodEnd: false,
          trialAvailable: false,
          limits: freeLimits,
        ),
      ),
      overrides: [
        biometricsProvider.overrideWithValue(FakeBiometrics(available: true)),
        secureStoreProvider.overrideWithValue(storage),
        pinStoreProvider.overrideWithValue(
          PinStore(storage, const PinHasher()),
        ),
      ],
    );
    await expectGolden('f6_settings');
  });
  testWidgets('F7 premium', (tester) async {
    const premiumLimits = PlanLimits(
      budgets: null,
      goals: null,
      bankSenders: null,
      aiQuestionsPerMonth: null,
      familyMembers: 5,
      statementImport: true,
      receiptScan: true,
      exports: true,
    );
    await show(
      tester,
      const SubscriptionScreen(),
      overrides: [
        plansProvider.overrideWith(
          (ref) async => [
            const Plan(
              code: PlanCode.premium,
              name: 'بريميوم',
              nameEn: 'Premium',
              description: 'مميزات أكتر لناصح بريميوم.',
              descriptionEn: 'More features with Naseh Premium.',
              monthlyPrice: 7900,
              yearlyPrice: 59900,
              limits: premiumLimits,
            ),
          ],
        ),
        billingOrdersProvider.overrideWith((ref) async => const []),
        billingOfferProvider.overrideWith((ref) async => null),
      ],
    );
    await expectGolden('f7_premium');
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
