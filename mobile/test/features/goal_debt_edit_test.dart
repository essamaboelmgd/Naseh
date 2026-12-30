import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/debts/presentation/debt_detail_screen.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/goals/presentation/goal_detail_screen.dart';

import '../correction_fixtures.dart';
import '../debt_fixtures.dart';
import '../finance_fixtures.dart';
import '../goal_fixtures.dart';
import '../helpers.dart';

/// Reads come from memory; edits go through the real repository.
class _Finance extends FakeFinance {
  _Finance()
    : super(
        goals: [goalJson()],
        debts: [debtJson(paid: 20000, status: 'PARTIAL')],
      );

  final api = RecordingApi();

  @override
  Future<void> updateGoalContribution(
    String id,
    String contributionId,
    Json body,
  ) => FinanceRepository(api).updateGoalContribution(id, contributionId, body);

  @override
  Future<void> updateDebtPayment(String id, String paymentId, Json body) =>
      FinanceRepository(api).updateDebtPayment(id, paymentId, body);
}

void main() {
  late _Finance fake;

  Future<void> show(WidgetTester tester, Widget screen) async {
    usePhoneScreen(tester);
    fake = _Finance();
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

  Future<void> tap(WidgetTester tester, Finder finder) async {
    await tester.ensureVisible(finder.first);
    await tester.pumpAndSettle();
    await tester.tap(finder.first);
    await tester.pumpAndSettle();
  }

  final cases = [
    (
      name: 'a goal movement',
      screen: const GoalDetailScreen(id: 'goal-1') as Widget,
      pencil: RegExp('^عدّل (إيداع|سحب) '),
      path: '/goals/goal-1/contributions/',
      reason: 'WITHDRAWN_ALREADY',
      refused: 'جزء من الإيداع ده اتسحب خلاص.',
    ),
    (
      name: 'a debt payment',
      screen: const DebtDetailScreen(id: 'debt-1'),
      pencil: RegExp('^عدّل السداد '),
      path: '/debts/debt-1/payments/pay-1',
      reason: 'BELOW_REFUNDED',
      refused: 'المبلغ أقل من اللي اترجع منه.',
    ),
  ];

  for (final c in cases) {
    Finder pencil() => find.byWidgetPredicate(
      (w) => w is IconButton && c.pencil.hasMatch(w.tooltip ?? ''),
    );

    testWidgets('editing ${c.name} sends only the changed amount', (
      tester,
    ) async {
      await show(tester, c.screen);
      expect(tester.getSize(pencil().first).height, greaterThanOrEqualTo(48));
      await tap(tester, pencil());
      await tester.enterText(find.byType(TextField).first, '321');
      await tap(tester, find.text('احفظ التعديل'));

      final (method, path, body) = fake.api.writes.single;
      expect(method, 'PATCH');
      expect(path, startsWith(c.path));
      expect(body, {'amount': 32100});
    });

    testWidgets('closing or saving ${c.name} unchanged sends nothing', (
      tester,
    ) async {
      await show(tester, c.screen);
      await tap(tester, pencil());
      await tap(tester, find.byTooltip('اقفل'));
      await tap(tester, pencil());
      await tap(tester, find.text('احفظ التعديل'));

      expect(fake.api.writes, isEmpty);
      expect(find.text('احفظ التعديل'), findsNothing);
    });

    testWidgets('a refused edit of ${c.name} says why', (tester) async {
      await show(tester, c.screen);
      await tap(tester, pencil());
      fake.api.refuse = refusal(c.reason);
      await tester.enterText(find.byType(TextField).first, '1');
      await tap(tester, find.text('احفظ التعديل'));

      expect(find.text(c.refused), findsOneWidget);
    });

    testWidgets('editing ${c.name} fits text twice the size', (tester) async {
      useLargeText(tester);
      await show(tester, c.screen);
      await tester.scrollUntilVisible(
        pencil(),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      await tap(tester, pencil());

      expect(tester.takeException(), isNull);
    });
  }
}
