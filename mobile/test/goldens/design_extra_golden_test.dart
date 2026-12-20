@Tags(['golden'])
library;

import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/storage/secure_store.dart';
import 'package:naseh/features/accounts/presentation/account_detail_parts.dart';
import 'package:naseh/features/accounts/presentation/account_sheet.dart';
import 'package:naseh/features/accounts/presentation/adjust_balance_dialog.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/auth/data/auth_models.dart';
import 'package:naseh/features/auth/presentation/code_screen.dart';
import 'package:naseh/features/auth/presentation/phone_screen.dart';
import 'package:naseh/features/auth/presentation/setup_screen.dart';
import 'package:naseh/features/budgets/presentation/budget_sheet.dart';
import 'package:naseh/features/debts/presentation/debt_detail_screen.dart';
import 'package:naseh/features/debts/presentation/debt_payment_sheet.dart';
import 'package:naseh/features/debts/presentation/debt_sheet.dart';
import 'package:naseh/features/debts/presentation/person_picker.dart';
import 'package:naseh/features/debts/presentation/person_sheet.dart';
import 'package:naseh/features/debts/presentation/settle_sheet.dart';
import 'package:naseh/features/finance/data/debt_models.dart';
import 'package:naseh/features/finance/data/finance_models.dart';
import 'package:naseh/features/finance/data/planning_models.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/finance/data/split_models.dart';
import 'package:naseh/features/home/presentation/home_screen.dart';
import 'package:naseh/features/home/presentation/home_shell.dart';
import 'package:naseh/features/lock/data/biometrics.dart';
import 'package:naseh/features/lock/data/pin_hasher.dart';
import 'package:naseh/features/lock/data/pin_store.dart';
import 'package:naseh/features/lock/presentation/unlock_screen.dart';
import 'package:naseh/features/recurring/presentation/pay_sheet.dart';
import 'package:naseh/features/recurring/presentation/recurring_detail_screen.dart';
import 'package:naseh/features/recurring/presentation/recurring_pickers.dart';
import 'package:naseh/features/settings/presentation/settings_screen.dart';
import 'package:naseh/features/soon/coming_soon_screen.dart';
import 'package:naseh/features/splits/presentation/split_builder_screen.dart';
import 'package:naseh/features/splits/presentation/splits_screen.dart';
import 'package:naseh/features/subscription/presentation/plan_card.dart';
import 'package:naseh/features/transactions/presentation/refund_sheet.dart';
import 'package:naseh/features/transactions/presentation/transaction_filters.dart';

import '../debt_fixtures.dart';
import '../design_fixtures.dart';
import '../finance_fixtures.dart';
import '../helpers.dart';

/// Screens, sheets and dialogs that have no Figma frame, drawn with content
/// shaped like the frames' so they can be judged next to them.
/// Regenerate with `flutter test --update-goldens --tags golden`.
void main() {
  Future<void> show(
    WidgetTester tester,
    Widget screen, {
    FakeFinance? finance,
    int? tab,
    Me? me,
    List<Override> overrides = const [],
  }) async {
    usePhoneScreen(tester);
    const statusBar = FakeViewPadding(top: 43 * 2);
    tester.view
      ..padding = statusBar
      ..viewPadding = statusBar;
    final page = tab == null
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
            finance ?? DesignFinance(debts: sampleDebts()),
          ),
          ...overrides,
        ],
      ),
    );
    await tester.pumpAndSettle();
  }

  /// Opens whatever [open] shows above an empty page, then draws the whole view.
  Future<void> showOver(
    WidgetTester tester,
    Future<void> Function(BuildContext context) open, {
    FakeFinance? finance,
    List<Override> overrides = const [],
  }) async {
    await show(
      tester,
      Builder(
        builder: (context) => Scaffold(
          body: TextButton(
            onPressed: () => open(context),
            child: const SizedBox.expand(),
          ),
        ),
      ),
      finance: finance,
      overrides: overrides,
    );
    await tester.tap(find.byType(TextButton));
    await tester.pumpAndSettle();
  }

  Future<void> expectGolden(String name) => expectLater(
    find.byType(MaterialApp),
    matchesGoldenFile('design_x_$name.png'),
  );

  final account = Account.fromJson(designBank);
  final debt = Debt.fromJson(sampleDebts().first);
  final person = Person.fromJson(personJson());
  final installment = Recurring.fromJson(designRecurring()[2]);
  final food = Budget.fromJson(designMonthBudgets().first);
  final expense = Transaction.fromJson(designTransactions().first);

  testWidgets('phone', (tester) async {
    await show(tester, const PhoneScreen());
    await expectGolden('phone');
  });

  testWidgets('code', (tester) async {
    await show(
      tester,
      const CodeScreen(
        sent: CodeSent(phone: '+201012345678', resendInSeconds: 30),
      ),
    );
    await expectGolden('code');
  });

  testWidgets('pin lock', (tester) async {
    final storage = MemorySecureStore()..values['naseh.biometric'] = '1';
    await show(
      tester,
      const UnlockScreen(),
      overrides: [
        biometricsProvider.overrideWithValue(
          FakeBiometrics(available: true, succeeds: false),
        ),
        secureStoreProvider.overrideWithValue(storage),
        pinStoreProvider.overrideWithValue(
          PinStore(storage, const PinHasher()),
        ),
      ],
    );
    await tester.tap(find.text('4'));
    await tester.pumpAndSettle();
    await expectGolden('pin_lock');
  });

  testWidgets('setup name and currency', (tester) async {
    await show(
      tester,
      const SetupScreen(),
      me: testMe(onboarded: false, name: null),
    );
    await tester.enterText(find.byType(TextField).first, 'عمر');
    await tester.pumpAndSettle();
    await expectGolden('setup_name');
  });

  testWidgets('coming soon', (tester) async {
    await show(tester, const ComingSoonScreen(feature: SoonFeature.naseh));
    await expectGolden('soon');
  });

  testWidgets('budget sheet', (tester) async {
    await showOver(tester, (context) => showBudgetSheet(context));
    await expectGolden('budget_sheet');
  });

  testWidgets('budget edit sheet', (tester) async {
    await showOver(
      tester,
      (context) => showBudgetSheet(context, editing: food),
    );
    await expectGolden('budget_edit_sheet');
  });

  testWidgets('delete budget dialog', (tester) async {
    await showOver(
      tester,
      (context) => showBudgetSheet(context, editing: food),
    );
    await tester.tap(find.text('امسح الميزانية'));
    await tester.pumpAndSettle();
    await expectGolden('budget_delete_dialog');
  });

  testWidgets('recurring detail', (tester) async {
    await show(
      tester,
      const RecurringDetailScreen(id: 'rec-phone'),
      finance: DesignFinance(recurring: designRecurring()),
    );
    await expectGolden('recurring_detail');
  });

  testWidgets('pay sheet', (tester) async {
    await showOver(tester, (context) => showPaySheet(context, installment));
    await expectGolden('pay_sheet');
  });

  testWidgets('category picker', (tester) async {
    await showOver(
      tester,
      (context) => showCategorySheet(
        context,
        categories: [
          for (final json in [designFood, designTransport, designBills])
            Category.fromJson(
              categoryJson(
                id: json['id']! as String,
                name: json['name']! as String,
                icon: json['icon']! as String,
                tone: json['tone']! as String,
              ),
            ),
        ],
        selectedId: 'cat-food',
      ),
    );
    await expectGolden('category_picker');
  });

  testWidgets('reminder picker', (tester) async {
    await showOver(
      tester,
      (context) => showReminderSheet(context, selected: 2),
    );
    await expectGolden('reminder_picker');
  });

  testWidgets('debt detail', (tester) async {
    await show(tester, const DebtDetailScreen(id: 'debt-2'));
    await expectGolden('debt_detail');
  });

  testWidgets('debt sheet', (tester) async {
    await showOver(tester, (context) => showDebtSheet(context));
    await expectGolden('debt_sheet');
  });

  testWidgets('debt payment sheet', (tester) async {
    await showOver(
      tester,
      (context) => showDebtPaymentSheet(
        context,
        debt,
        clock: () => DateTime(2026, 12, 15, 12),
      ),
    );
    await expectGolden('debt_payment_sheet');
  });

  testWidgets('settle sheet', (tester) async {
    await showOver(
      tester,
      (context) => showSettleSheet(
        context,
        title: 'سدّد كل الديون',
        message: 'هنسجّل سداد كل اللي عليك لأحمد سامي.',
        confirmLabel: 'سدّد 2,500 ج.م',
      ),
    );
    await expectGolden('settle_sheet');
  });

  testWidgets('person sheet', (tester) async {
    await showOver(tester, (context) => showPersonSheet(context, person));
    await expectGolden('person_sheet');
  });

  testWidgets('person picker', (tester) async {
    await showOver(tester, (context) => showPersonPicker(context));
    await expectGolden('person_picker');
  });

  testWidgets('splits list', (tester) async {
    await show(tester, const SplitsScreen());
    await expectGolden('splits');
  });

  testWidgets('split builder', (tester) async {
    await show(tester, const SplitBuilderScreen());
    await tester.tap(find.text('بالأصناف'));
    await tester.pumpAndSettle();
    await expectGolden('split_builder');
  });

  testWidgets('currency picker', (tester) async {
    await show(tester, const SettingsScreen());
    await tester.scrollUntilVisible(find.text('جنيه مصري'), 200);
    await tester.ensureVisible(find.text('جنيه مصري'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('جنيه مصري'));
    await tester.pumpAndSettle();
    await expectGolden('currency_picker');
  });

  testWidgets('current plan card', (tester) async {
    await show(
      tester,
      const Scaffold(
        body: Padding(
          padding: EdgeInsets.fromLTRB(20, 80, 20, 0),
          child: CurrentPlanCard(),
        ),
      ),
    );
    await expectGolden('plan_card');
  });

  testWidgets('account sheet', (tester) async {
    await showOver(tester, (context) => showAccountSheet(context));
    await expectGolden('account_sheet');
  });

  testWidgets('adjust balance dialog', (tester) async {
    await showOver(
      tester,
      (context) => showAdjustBalanceDialog(context, account),
    );
    await expectGolden('adjust_balance');
  });

  testWidgets('account menu', (tester) async {
    await showOver(
      tester,
      (context) => showAccountMenu(context, account, busy: false),
    );
    await expectGolden('account_menu');
  });

  testWidgets('transaction type filter', (tester) async {
    await showOver(tester, (context) => showTypeFilter(context, null));
    await expectGolden('type_filter');
  });

  testWidgets('refund sheet', (tester) async {
    await showOver(tester, (context) => showRefundSheet(context, expense));
    await expectGolden('refund_sheet');
  });

  testWidgets('empty home', (tester) async {
    await show(
      tester,
      const HomeScreen(),
      finance: FakeFinance(dashboard: emptyDashboardJson()),
      tab: 0,
    );
    await expectGolden('home_empty');
  });

  testWidgets('loading', (tester) async {
    usePhoneScreen(tester);
    await tester.pumpWidget(
      testApp(
        const SplitsScreen(),
        overrides: [
          meProvider.overrideWithValue(testMe()),
          financeRepositoryProvider.overrideWithValue(_NeverFinance()),
        ],
      ),
    );
    await tester.pump();
    await expectGolden('loading');
  });

  testWidgets('error', (tester) async {
    usePhoneScreen(tester);
    await tester.pumpWidget(
      testApp(
        const SplitsScreen(),
        overrides: [
          meProvider.overrideWithValue(testMe()),
          financeRepositoryProvider.overrideWithValue(_BrokenFinance()),
        ],
      ),
    );
    await tester.pumpAndSettle();
    await expectGolden('error');
  });

  testWidgets('snack bar', (tester) async {
    await show(
      tester,
      Builder(
        builder: (context) => Scaffold(
          body: TextButton(
            onPressed: () => ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(
                content: Text(
                  'وصلت للحد الأقصى من الميزانيات في الباقة المجانية',
                ),
                action: SnackBarAction(label: 'الباقات', onPressed: _noop),
              ),
            ),
            child: const SizedBox.expand(),
          ),
        ),
      ),
    );
    await tester.tap(find.byType(TextButton));
    await tester.pumpAndSettle();
    await expectGolden('snack_bar');
  });
}

void _noop() {}

class _NeverFinance extends FakeFinance {
  @override
  Future<SplitList> splits() => Future.any(const []);
}

class _BrokenFinance extends FakeFinance {
  @override
  Future<SplitList> splits() async => throw Exception('offline');
}
