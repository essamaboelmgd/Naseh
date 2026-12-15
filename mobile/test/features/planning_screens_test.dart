import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/theme/tokens.g.dart';
import 'package:naseh/features/accounts/presentation/account_detail_screen.dart';
import 'package:naseh/features/budgets/presentation/budget_detail_screen.dart';
import 'package:naseh/features/budgets/presentation/budget_sheet.dart';
import 'package:naseh/features/budgets/presentation/budgets_tab.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/finance/presentation/finance_widgets.dart';
import 'package:naseh/features/planning/presentation/planning_screen.dart';
import 'package:naseh/features/recurring/presentation/recurring_detail_screen.dart';
import 'package:naseh/features/record/presentation/transfer_screen.dart';
import 'package:naseh/features/recurring/presentation/recurring_tab.dart';

import '../finance_fixtures.dart';
import '../helpers.dart';
import '../planning_fixtures.dart';

void main() {
  late FakeFinance fake;

  Future<void> show(
    WidgetTester tester,
    Widget screen, {
    FakeFinance? finance,
  }) async {
    usePhoneScreen(tester);
    fake = finance ?? FakeFinance();
    await tester.pumpWidget(
      testApp(
        screen,
        overrides: [financeRepositoryProvider.overrideWithValue(fake)],
      ),
    );
    await tester.pumpAndSettle();
  }

  Color barColor(WidgetTester tester, String budgetId) =>
      tester.widget<ShareBar>(find.byKey(ValueKey('bar-$budgetId'))).color;

  group('budgets', () {
    testWidgets('each card is coloured by its status', (tester) async {
      await show(tester, const Scaffold(body: BudgetsTab()));

      expect(barColor(tester, 'bud-food'), NasehColors.brand500);
      expect(barColor(tester, 'bud-transport'), NasehColors.warning500);
      expect(barColor(tester, 'bud-fun'), NasehColors.danger500);
      expect(find.text('ماشي كويس'), findsOneWidget);
      expect(find.text('قربت'), findsOneWidget);
      expect(find.text('عديت الحد'), findsOneWidget);
    });

    testWidgets('a card shows what is left and the daily allowance', (
      tester,
    ) async {
      await show(tester, const Scaffold(body: BudgetsTab()));

      expect(find.textContaining('باقي 2,500 ج.م'), findsOneWidget);
      expect(find.textContaining('في اليوم'), findsWidgets);
      expect(find.text('عديت الحد بـ 150 ج.م'), findsOneWidget);
      expect(find.text('فاضل 17 يوم'), findsWidgets);
    });

    testWidgets('no budgets shows the empty state', (tester) async {
      await show(
        tester,
        const Scaffold(body: BudgetsTab()),
        finance: FakeFinance(budgets: const []),
      );

      expect(find.text('لسه مفيش ميزانيات'), findsOneWidget);
    });

    testWidgets('the sheet validates, then sends the budget', (tester) async {
      await show(
        tester,
        Builder(
          builder: (context) => Scaffold(
            body: TextButton(
              onPressed: () => showBudgetSheet(context),
              child: const Text('افتح'),
            ),
          ),
        ),
      );
      await tester.tap(find.text('افتح'));
      await tester.pumpAndSettle();

      await tester.tap(find.text('ضيف الميزانية'));
      await tester.pumpAndSettle();
      expect(find.text('اكتب اسم للميزانية.'), findsOneWidget);
      expect(find.text('اختار فئة واحدة على الأقل.'), findsOneWidget);
      expect(fake.createdBudgets, isEmpty);

      await tester.enterText(find.byType(TextField).at(0), 'أكل');
      await tester.enterText(find.byType(TextField).at(1), '٤٠٠٠');
      await tester.tap(find.text('أكل وشرب'));
      await tester.pump();
      await tester.tap(find.text('ضيف الميزانية'));
      await tester.pumpAndSettle();

      expect(fake.createdBudgets.single['amount'], 400000);
      expect(fake.createdBudgets.single['categoryIds'], ['cat-food']);
    });

    testWidgets('the detail shows the ring, six periods and transactions', (
      tester,
    ) async {
      await show(tester, const BudgetDetailScreen(id: 'bud-fun'));

      expect(find.text('130%'), findsOneWidget);
      expect(find.text('عديت الحد بـ 150 ج.م'), findsOneWidget);
      expect(find.text('طلبات'), findsOneWidget);
      expect(find.text('أرشف الميزانية', skipOffstage: false), findsOneWidget);
    });
  });

  group('recurring', () {
    testWidgets('groups the payments into sections', (tester) async {
      await show(tester, const Scaffold(body: RecurringTab()));

      expect(find.text('متأخر (1)'), findsOneWidget);
      expect(find.text('الأسبوع ده (1)'), findsOneWidget);
      expect(find.text('بعدين (2)'), findsOneWidget);
      expect(find.text('متأخر يومين'), findsOneWidget);
      expect(find.text('بعد 3 أيام'), findsOneWidget);
      expect(find.text('3 من 12 · قسط الموبايل'), findsNothing);
      expect(find.textContaining('3 من 12'), findsOneWidget);
    });

    testWidgets('a filter chip narrows the list to one kind', (tester) async {
      await show(tester, const Scaffold(body: RecurringTab()));

      await tester.tap(find.text('أقساط'));
      await tester.pumpAndSettle();

      expect(find.text('قسط الموبايل'), findsOneWidget);
      expect(find.text('فاتورة الكهرباء'), findsNothing);
    });

    testWidgets('a suggestion opens the sheet already filled in', (
      tester,
    ) async {
      await show(
        tester,
        const Scaffold(body: RecurringTab()),
        finance: FakeFinance(suggestions: [suggestionJson()]),
      );

      expect(find.text('لقينا اشتراكات بتتكرر'), findsOneWidget);
      await tester.tap(find.text('تابعها'));
      await tester.pumpAndSettle();

      expect(find.text('سبوتيفاي'), findsWidgets);
      await tester.tap(find.text('ضيف الدفعة'));
      await tester.pumpAndSettle();

      final body = fake.createdRecurring.single;
      expect(body['name'], 'سبوتيفاي');
      expect(body['amount'], 9900);
      expect(body['kind'], 'SUBSCRIPTION');
    });

    testWidgets('paying sends the account and amount shown', (tester) async {
      await show(tester, const RecurringDetailScreen(id: 'rec-internet'));

      await tester.tap(find.text('ادفع'));
      await tester.pumpAndSettle();
      expect(find.text('ادفع إنترنت البيت'), findsOneWidget);

      await tester.tap(find.text('ادفع').last);
      await tester.pumpAndSettle();

      final (id, body) = fake.paid.single;
      expect(id, 'rec-internet');
      expect(body, {'accountId': 'acc-1', 'amount': 38000});
      expect(find.text('اتدفعت.'), findsOneWidget);
    });

    testWidgets('the other actions call the repository', (tester) async {
      await show(tester, const RecurringDetailScreen(id: 'rec-phone'));

      await tester.tap(find.text('اتدفع برّه'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('مش مستحق'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('تراجع'));
      await tester.pumpAndSettle();

      expect(fake.recurringActions, [
        'outside:rec-phone',
        'skip:rec-phone',
        'undo:rec-phone',
      ]);
    });

    testWidgets('the detail shows installment progress and history', (
      tester,
    ) async {
      await show(tester, const RecurringDetailScreen(id: 'rec-phone'));

      expect(find.textContaining('3 من 12'), findsOneWidget);
      expect(find.text('اتدفعت'), findsOneWidget);
      expect(find.text('اتخطّت'), findsOneWidget);
    });
  });

  group('credit cards', () {
    testWidgets('the account detail shows the card summary panel', (
      tester,
    ) async {
      await show(tester, const AccountDetailScreen(id: 'acc-card'));

      expect(find.text('الكارت'), findsOneWidget);
      expect(find.text('عليك'), findsOneWidget);
      expect(find.text('استخدمت 24%'), findsOneWidget);
      expect(find.textContaining('المتاح'), findsOneWidget);
      expect(find.textContaining('27 يوم'), findsOneWidget);
      expect(find.text('الحد الأدنى للسداد'), findsOneWidget);
      expect(find.text('ادفع الكارت'), findsOneWidget);
    });

    testWidgets('a bank account has no card panel', (tester) async {
      await show(tester, const AccountDetailScreen(id: 'acc-1'));

      expect(find.text('الكارت'), findsNothing);
    });

    testWidgets('pay card opens the record sheet as a transfer to it', (
      tester,
    ) async {
      await show(tester, const AccountDetailScreen(id: 'acc-card'));

      await tester.ensureVisible(find.text('ادفع الكارت'));
      await tester.tap(find.text('ادفع الكارت'));
      await tester.pumpAndSettle();

      expect(find.byType(TransferScreen), findsOneWidget);
      expect(find.text('كارت CIB'), findsWidgets);
    });
  });

  testWidgets('the planning tabs switch between budgets and payments', (
    tester,
  ) async {
    await show(tester, const PlanningScreen());

    expect(find.text('صرفت من ميزانياتك'), findsOneWidget);
    expect(find.text('بتدفع كل شهر'), findsNothing);

    await tester.tap(find.text('المدفوعات المتكررة'));
    await tester.pumpAndSettle();

    expect(find.text('بتدفع كل شهر'), findsOneWidget);
    expect(find.text('صرفت من ميزانياتك'), findsNothing);
  });
}
