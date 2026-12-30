import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/theme/app_theme.dart';
import 'package:naseh/core/widgets/naseh_chip.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/debts/presentation/debt_detail_screen.dart';
import 'package:naseh/features/debts/presentation/debts_screen.dart';
import 'package:naseh/features/debts/presentation/person_screen.dart';
import 'package:naseh/features/debts/presentation/statement_screen.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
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
        overrides: [
          meProvider.overrideWithValue(testMe()),
          financeRepositoryProvider.overrideWithValue(fake),
        ],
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

  group('debts screen', () {
    testWidgets('lists the people with what they owe and the totals', (
      tester,
    ) async {
      await show(tester, const DebtsScreen());

      expect(find.text('ليك عند الناس'), findsOneWidget);
      expect(find.text('عليك للناس'), findsOneWidget);
      expect(find.text('علي'), findsOneWidget);
      expect(find.byTooltip('دين جديد'), findsOneWidget);
      expect(find.text('فواتير متقسمة'), findsOneWidget);
      expect(find.textContaining('الديون اللي عليك كبيرة'), findsOneWidget);
    });

    testWidgets('a chip narrows the list to people the user owes', (
      tester,
    ) async {
      await show(tester, const DebtsScreen());

      await tester.tap(find.text('عليك').last);
      await tester.pumpAndSettle();

      expect(find.text('علي'), findsNothing);
      expect(find.text('مفيش حد هنا.'), findsOneWidget);
    });
  });

  testWidgets('a person screen settles everything they owe', (tester) async {
    await show(tester, const PersonScreen(id: 'per-ali'));

    expect(find.text('علي عليه ليك'), findsOneWidget);
    await press(tester, find.text('سجّل سداد'));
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
      expect(find.byTooltip(RegExp('^امسح السداد .')), findsOneWidget);
      expect(find.byTooltip(RegExp('^عدّل السداد .')), findsOneWidget);
    });
  });

  testWidgets('a statement shows the running balance', (tester) async {
    await show(tester, const StatementScreen(id: 'per-ali'));

    expect(find.text('كشف حساب · \u2068علي\u2069'), findsOneWidget);
    expect(find.text('1,300'), findsWidgets);
    expect(find.text('800'), findsOneWidget);
    expect(find.text('الصافي: علي عليه'), findsOneWidget);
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
      final chip = tester.widget<NasehChip>(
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
      await tester.pump(const Duration(seconds: 1));
      await tester.pumpAndSettle();

      final previewed = fake.previewedSplits.single;
      expect(previewed['method'], 'EQUAL');
      expect(previewed['subtotal'], 20000);
      expect((previewed['participants']! as List).length, 2);
      expect(find.text('123.45'), findsOneWidget);
      expect(find.text('123.46'), findsOneWidget);

      await tester.tap(find.text('احفظ الفاتورة'));
      await tester.pumpAndSettle();

      final body = fake.createdSplits.single;
      expect(body['subtotal'], 20000);
      expect(body['title'], 'عشا');
      expect((body['participants']! as List).length, 2);
      expect(find.text('الفاتورة'), findsOneWidget);
    });

    testWidgets('asks the server again only when the draft changes', (
      tester,
    ) async {
      await show(tester, const SplitBuilderScreen());

      await tester.tap(find.text('ضيف شخص'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('علي'));
      await tester.pumpAndSettle();
      expect(fake.previewedSplits, isEmpty);

      await tester.enterText(find.byType(TextFormField).at(1), '200');
      await tester.pump(const Duration(seconds: 1));
      await tester.enterText(find.byType(TextFormField).at(1), '200');
      await tester.pump(const Duration(seconds: 1));
      expect(fake.previewedSplits, hasLength(1));

      await tester.enterText(find.byType(TextFormField).at(2), '14');
      await tester.pump(const Duration(seconds: 1));
      expect(fake.previewedSplits.last['taxPercent'], 14);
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

    expect(
      find.textContaining('بيقول إنه دفع', findRichText: true),
      findsOneWidget,
    );
    expect(find.textContaining('دفعت', findRichText: true), findsWidgets);
    await tester.scrollUntilVisible(
      find.text('naseh.app/s/tok1234567890'),
      300,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('naseh.app/s/tok1234567890'), findsOneWidget);
  });
}
