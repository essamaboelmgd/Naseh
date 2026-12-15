import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/theme/app_theme.dart';
import 'package:naseh/features/debts/presentation/debt_detail_screen.dart';
import 'package:naseh/features/debts/presentation/person_screen.dart';
import 'package:naseh/features/debts/presentation/statement_screen.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/planning/presentation/planning_screen.dart';
import 'package:naseh/features/splits/presentation/split_builder_screen.dart';
import 'package:naseh/features/splits/presentation/split_detail_screen.dart';
import 'package:naseh/features/splits/presentation/splits_screen.dart';
import 'package:naseh/features/transactions/presentation/transaction_detail_screen.dart';

import '../finance_fixtures.dart';
import '../helpers.dart';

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

  Future<void> press(WidgetTester tester, Finder finder) async {
    await tester.ensureVisible(finder);
    await tester.pumpAndSettle();
    await tester.tap(finder);
    await tester.pumpAndSettle();
  }

  Future<void> openDebtsTab(WidgetTester tester) async {
    await show(tester, const PlanningScreen());
    await tester.tap(find.text('الديون'));
    await tester.pumpAndSettle();
  }

  group('debts tab', () {
    testWidgets('lists what people owe, grouped by person', (tester) async {
      await openDebtsTab(tester);

      expect(find.text('علي'), findsOneWidget);
      expect(find.text('سارة'), findsOneWidget);
      expect(find.text('عمر'), findsNothing);
      expect(find.text('سلفة الإيجار'), findsOneWidget);
      expect(find.text('غدا'), findsOneWidget);
      expect(find.text('دينين'), findsOneWidget);
      expect(find.byTooltip('قسّم فاتورة'), findsOneWidget);
      expect(find.textContaining('الديون اللي عليك كبيرة'), findsOneWidget);
    });

    testWidgets('the other segment shows what the user owes', (tester) async {
      await openDebtsTab(tester);

      await tester.tap(find.text('عليك').last);
      await tester.pumpAndSettle();

      expect(find.text('عمر'), findsOneWidget);
      expect(find.text('علي'), findsNothing);
    });

    testWidgets('settling the selected debts calls the repository', (
      tester,
    ) async {
      await openDebtsTab(tester);

      await tester.tap(find.text('تحديد'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('سلفة الإيجار'));
      await press(tester, find.text('كشف الدكتور'));
      await press(tester, find.textContaining('سدد المحدد (2)'));
      expect(find.text('من غير حساب'), findsWidgets);

      await tester.tap(find.text('سدد').last);
      await tester.pumpAndSettle();

      expect(fake.settledDebts.single, ['debt-1', 'debt-3']);
    });
  });

  testWidgets('a person screen settles everything they owe', (tester) async {
    await show(tester, const PersonScreen(id: 'per-ali'));

    expect(find.text('ألو'), findsOneWidget);
    await press(tester, find.text('سدد الكل'));
    await press(tester, find.text('سجّل الاستلام'));

    expect(fake.settledPeople.single.$1, 'per-ali');
    expect(find.text('اتسدد كله.'), findsOneWidget);
  });

  testWidgets('the splits list shows who has paid', (tester) async {
    await show(tester, const SplitsScreen());

    expect(find.text('عشا الجمعة'), findsOneWidget);
    expect(find.textContaining('سدّد 1 من 3'), findsOneWidget);
  });

  group('debt detail', () {
    testWidgets('records a payment of the remaining amount', (tester) async {
      await show(tester, const DebtDetailScreen(id: 'debt-2'));

      expect(find.text('الباقي'), findsOneWidget);
      await tester.tap(find.text('سجّل سداد'));
      await tester.pumpAndSettle();
      expect(find.text('الباقي 300 ج.م'), findsOneWidget);

      await tester.tap(find.text('سجّل').last);
      await tester.pumpAndSettle();

      expect(fake.payments.single.$1, 'debt-2');
      expect(fake.payments.single.$2, {'amount': 30000});
      expect(find.text('اتسجّل السداد.'), findsOneWidget);
    });

    testWidgets('a payment above the remaining amount is refused', (
      tester,
    ) async {
      await show(tester, const DebtDetailScreen(id: 'debt-2'));

      await tester.tap(find.text('سجّل سداد'));
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextField).first, '999');
      await tester.tap(find.text('سجّل').last);
      await tester.pumpAndSettle();

      expect(find.text('المبلغ أكبر من الباقي.'), findsOneWidget);
      expect(fake.payments, isEmpty);
    });

    testWidgets('shows the payments already made', (tester) async {
      await show(tester, const DebtDetailScreen(id: 'debt-2'));

      expect(find.text('السداد'), findsOneWidget);
      expect(find.byTooltip('امسح السداد'), findsOneWidget);
    });
  });

  testWidgets('a statement shows the running balance', (tester) async {
    await show(tester, const StatementScreen(id: 'per-ali'));

    expect(find.text('كشف حساب علي'), findsOneWidget);
    expect(find.text('+ 1,300'), findsWidgets);
    expect(find.text('+ 800'), findsOneWidget);
  });

  group('debt transactions', () {
    testWidgets('detail hides edit and delete and opens the debt', (
      tester,
    ) async {
      final json = {
        ...transactionJson(
          id: 'tx-debt',
          type: 'DEBT_OUT',
          amount: 100000,
          title: null,
          occurredAt: today(10, 0),
        ),
        'debt': {'id': 'debt-1', 'personName': 'علي', 'direction': 'LENT'},
      };
      await show(
        tester,
        const TransactionDetailScreen(id: 'tx-debt'),
        finance: FakeFinance(transactions: [json]),
      );

      expect(find.text('سلّفت'), findsOneWidget);
      expect(find.text('افتح الدين'), findsOneWidget);
      expect(find.text('تعديل'), findsNothing);
      expect(find.text('مسح'), findsNothing);
      expect(find.text('استرجاع'), findsNothing);
    });
  });

  group('split builder', () {
    testWidgets('adds items and assigns them to people', (tester) async {
      await show(tester, const SplitBuilderScreen());

      await tester.tap(find.text('بالأصناف'));
      await tester.pumpAndSettle();
      expect(find.text('الأصناف'), findsOneWidget);

      await press(tester, find.text('ضيف صنف'));
      expect(find.text('الصنف'), findsNWidgets(2));

      await press(tester, find.byKey(const ValueKey('assign-i0-me')));
      final chip = tester.widget<FilterChip>(
        find.byKey(const ValueKey('assign-i0-me')),
      );
      expect(chip.selected, isTrue);
    });

    testWidgets('previews the shares and saves the body', (tester) async {
      usePhoneScreen(tester);
      fake = FakeFinance();
      final router = GoRouter(
        routes: [
          GoRoute(path: '/', builder: (_, _) => const SplitBuilderScreen()),
          GoRoute(
            path: '/splits/:id',
            builder: (_, _) => const Scaffold(body: Text('الفاتورة')),
          ),
        ],
      );
      addTearDown(router.dispose);
      await tester.pumpWidget(
        ProviderScope(
          overrides: [financeRepositoryProvider.overrideWithValue(fake)],
          child: MaterialApp.router(
            theme: AppTheme.light(),
            locale: const Locale('ar', 'EG'),
            supportedLocales: const [Locale('ar', 'EG')],
            localizationsDelegates: GlobalMaterialLocalizations.delegates,
            routerConfig: router,
          ),
        ),
      );
      await tester.pumpAndSettle();

      await tester.enterText(find.byType(TextFormField).first, 'عشا');
      await tester.tap(find.text('ضيف شخص'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('علي'));
      await tester.pumpAndSettle();

      await tester.enterText(find.byType(TextFormField).at(1), '200');
      await tester.pumpAndSettle();
      expect(find.text('100'), findsWidgets);

      await tester.tap(find.text('احفظ الفاتورة'));
      await tester.pumpAndSettle();

      final body = fake.createdSplits.single;
      expect(body['subtotal'], 20000);
      expect(body['title'], 'عشا');
      expect((body['participants']! as List).length, 2);
      expect(find.text('الفاتورة'), findsOneWidget);
    });

    testWidgets('validation shows before anything is sent', (tester) async {
      await show(tester, const SplitBuilderScreen());

      await tester.tap(find.text('احفظ الفاتورة'));
      await tester.pumpAndSettle();

      expect(find.text('اكتب اسم الفاتورة.'), findsOneWidget);
      expect(fake.createdSplits, isEmpty);
    });
  });

  testWidgets('a split shows shares and who has paid', (tester) async {
    await show(tester, const SplitDetailScreen(id: 'split-1'));

    expect(find.text('بيقول إنه دفع'), findsOneWidget);
    expect(find.text('سدّد'), findsOneWidget);
    expect(find.text('سجّل إنه دفع'), findsNWidgets(1));
    await tester.scrollUntilVisible(
      find.text('https://naseh.app/s/tok1234567890'),
      300,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('https://naseh.app/s/tok1234567890'), findsOneWidget);
  });
}
