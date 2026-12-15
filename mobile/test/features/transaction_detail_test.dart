import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/theme/app_theme.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/transactions/presentation/transaction_detail_screen.dart';

import '../finance_fixtures.dart';
import '../helpers.dart';

void main() {
  late FakeFinance fake;

  Future<void> openDetail(WidgetTester tester) async {
    usePhoneScreen(tester);
    fake = FakeFinance();
    final router = GoRouter(
      routes: [
        GoRoute(
          path: '/',
          builder: (_, _) => const Scaffold(body: Text('القايمة')),
        ),
        GoRoute(
          path: '/transactions/:id',
          builder: (_, state) =>
              TransactionDetailScreen(id: state.pathParameters['id']!),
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
    unawaited(router.push('/transactions/tx-1'));
    await tester.pumpAndSettle();
  }

  testWidgets('shows the facts and the actions for an expense', (tester) async {
    await openDetail(tester);

    expect(find.text('طلبات'), findsOneWidget);
    expect(find.text('− 185'), findsOneWidget);
    expect(find.text('حساب المرتب'), findsOneWidget);
    expect(find.byTooltip('تعديل'), findsOneWidget);
    expect(find.text('استرجاع'), findsOneWidget);
    expect(find.text('امسح'), findsOneWidget);
  });

  testWidgets('asks before deleting, then goes back to the list', (
    tester,
  ) async {
    await openDetail(tester);

    await tester.tap(find.text('امسح'));
    await tester.pumpAndSettle();
    expect(find.text('تمسح العملية؟'), findsOneWidget);
    expect(fake.deleted, isEmpty);

    await tester.tap(find.text('أكيد، امسحها'));
    await tester.pumpAndSettle();

    expect(fake.deleted, ['tx-1']);
    expect(find.text('القايمة'), findsOneWidget);
  });

  testWidgets('refunds the whole amount when the field is left empty', (
    tester,
  ) async {
    await openDetail(tester);

    await tester.tap(find.text('استرجاع'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('سجّل الاسترجاع'));
    await tester.pumpAndSettle();

    expect(fake.refunds, [('tx-1', null)]);
  });

  testWidgets('refuses a refund bigger than what is left', (tester) async {
    await openDetail(tester);

    await tester.tap(find.text('استرجاع'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), '١٩٩');
    await tester.tap(find.text('سجّل الاسترجاع'));
    await tester.pumpAndSettle();

    expect(find.text('المبلغ أكبر من اللي فاضل يترجع.'), findsOneWidget);
    expect(fake.refunds, isEmpty);
  });
}
