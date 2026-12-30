import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/storage/secure_store.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/finance/data/plan_models.dart';
import 'package:naseh/features/plan/presentation/plan_screen.dart';

import '../design_plan_fixtures.dart';
import '../finance_fixtures.dart';
import '../goal_fixtures.dart';
import '../helpers.dart';

void main() {
  late FakeFinance fake;
  late MemorySecureStore store;

  Future<void> show(
    WidgetTester tester, {
    FakeFinance? finance,
    bool introSeen = true,
    bool dark = false,
  }) async {
    usePhoneScreen(tester);
    fake = finance ?? DesignPlanFinance();
    store = MemorySecureStore();
    if (introSeen) store.values['naseh.planIntroSeen'] = '1';
    await tester.pumpWidget(
      testApp(
        const PlanScreen(),
        dark: dark,
        overrides: [
          meProvider.overrideWithValue(testMe()),
          financeRepositoryProvider.overrideWithValue(fake),
          secureStoreProvider.overrideWithValue(store),
        ],
      ),
    );
    await tester.pumpAndSettle();
  }

  Future<void> scrollTo(WidgetTester tester, Finder target) async {
    await tester.scrollUntilVisible(
      target,
      300,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.ensureVisible(target);
    await tester.pumpAndSettle();
  }

  Future<void> tapIn(WidgetTester tester, Finder target) async {
    await tester.ensureVisible(target);
    await tester.pumpAndSettle();
    await tester.tap(target);
    await tester.pumpAndSettle();
  }

  Future<void> typeIn(WidgetTester tester, String title, String text) async {
    final field = find.byKey(ValueKey('share-$title'));
    await tester.ensureVisible(field);
    await tester.pumpAndSettle();
    await tester.enterText(field, text);
    await tester.pumpAndSettle();
  }

  Future<void> openSplit(WidgetTester tester) async {
    await scrollTo(tester, find.text('غيّر طريقة التوزيع'));
    await tester.tap(find.text('غيّر طريقة التوزيع'));
    await tester.pumpAndSettle();
  }

  group('model', () {
    test('reads five buckets, the investment split and the spending basis', () {
      final plan = FinancialPlan.fromJson(
        planJson(
          allocation: {
            'essentials': 40,
            'wants': 20,
            'savings': 10,
            'investments': 20,
            'debts': 10,
          },
          investmentSplit: [
            {'kind': 'GOLD', 'percent': 100},
          ],
        ),
      );

      expect(plan.settings.allocation!.total, 100);
      expect(plan.settings.allocation!.debts, 10);
      expect(plan.settings.investmentSplit!.single.kind, InvestmentKind.gold);
      expect(plan.investment!.split, hasLength(3));
      expect(plan.emergency.spendingMonths, 3);
      expect(
        plan.splitOf(PlanStrategy.rule503020)!.amounts![BucketKey.wants],
        360000,
      );
    });
  });

  group('plan page', () {
    testWidgets('shows the first-visit explainer once', (tester) async {
      await show(tester, introSeen: false);

      expect(find.text('دي خطتك المالية'), findsOneWidget);
      await tester.tap(find.text('فهمت'));
      await tester.pumpAndSettle();

      expect(find.text('دي خطتك المالية'), findsNothing);
      expect(store.values['naseh.planIntroSeen'], '1');
    });

    testWidgets('the help button opens the guide', (tester) async {
      await show(tester);

      await tester.tap(find.byTooltip('إزاي تستخدم الخطة'));
      await tester.pumpAndSettle();

      expect(find.text('إزاي تستخدم خطتك'), findsOneWidget);
      expect(find.text('صندوق الطوارئ'), findsWidgets);
    });

    testWidgets('explains the emergency target and changes the months', (
      tester,
    ) async {
      await show(tester);
      final formula = find.byKey(const ValueKey('emergency-formula'));
      await scrollTo(tester, formula);

      final text = tester.widget<Text>(formula).data!;
      expect(text, contains('متوسط مصروفك آخر 3 شهور'));
      expect(text, contains('مضروب في 3 شهور'));
      expect(find.textContaining('الهدف المقترح: 36,000'), findsOneWidget);

      await tester.tap(find.bySemanticsLabel('شهر زيادة'));
      await tester.pumpAndSettle();

      expect(fake.planUpdates.single, {'emergencyMonths': 4});
    });

    testWidgets('names every timeline row and explains the section', (
      tester,
    ) async {
      final finance = DesignPlanFinance();
      final timeline = finance.planData['timeline']! as List<Object?>;
      timeline.insert(0, {
        'type': 'INCOME',
        'date': '2026-11-26',
        'title': null,
        'amount': 50000,
        'status': 'DONE',
        'kind': null,
        'recurringId': null,
      });
      await show(tester, finance: finance);
      await scrollTo(tester, find.textContaining('فلوسك الشهر ده بالتاريخ'));
      expect(find.textContaining('فلوسك الشهر ده بالتاريخ'), findsOneWidget);
      await scrollTo(tester, find.text('يفضل لمصاريفك اليومية'));

      expect(find.text('دخل وصلك'), findsOneWidget);
      expect(find.text('تحويش لأهدافك'), findsOneWidget);
      expect(find.textContaining('مصيف الساحل'), findsWidgets);
    });

    testWidgets('shows the investment split with server amounts', (
      tester,
    ) async {
      await show(tester);
      await scrollTo(tester, find.text('عدّل تقسيم الاستثمار'));

      expect(find.text('فلوس الاستثمار'), findsOneWidget);
      expect(find.text('دهب'), findsOneWidget);
      expect(find.text('شهادات وودايع'), findsOneWidget);
    });
  });

  group('split sheet', () {
    testWidgets('explains each choice in one line with its amounts', (
      tester,
    ) async {
      await show(tester);
      await openSplit(tester);

      expect(find.textContaining('نص دخلك للضروريات'), findsWidgets);
      expect(find.textContaining('أول ما تقبض تشيل'), findsOneWidget);
      expect(find.textContaining('6,000'), findsWidgets);
    });

    testWidgets('custom split flags the gap, fills it and saves all parts', (
      tester,
    ) async {
      await show(tester);
      await openSplit(tester);
      await tapIn(tester, find.text('قسّم بإيدك'));

      await typeIn(tester, 'رغبات', '20');
      await typeIn(tester, 'سداد ديون', '5');
      await tester.pumpAndSettle();
      expect(find.textContaining('فاضل 5%'), findsOneWidget);

      await tapIn(tester, find.text('احفظ التوزيع'));
      expect(fake.planUpdates, isEmpty);
      expect(find.text('لازم مجموع النسب يبقى 100%.'), findsOneWidget);

      await tapIn(tester, find.text('حطهم في الادخار'));
      await tester.pump(const Duration(milliseconds: 400));
      await tester.pumpAndSettle();
      expect(find.textContaining('تمام كده'), findsOneWidget);
      expect(fake.planPreviews, isNotEmpty);

      await tapIn(tester, find.text('احفظ التوزيع'));
      expect(fake.planUpdates.single['allocation'], {
        'essentials': 50,
        'wants': 20,
        'savings': 25,
        'investments': 0,
        'debts': 5,
      });
    });

    testWidgets('a zero bucket is allowed', (tester) async {
      await show(tester);
      await openSplit(tester);
      await tapIn(tester, find.text('قسّم بإيدك'));

      await typeIn(tester, 'ضروريات', '0');
      await typeIn(tester, 'رغبات', '80');
      await tester.pumpAndSettle();
      await tapIn(tester, find.text('احفظ التوزيع'));

      expect((fake.planUpdates.single['allocation']! as Map)['essentials'], 0);
    });
  });

  group('investment sheet', () {
    testWidgets('saves a split across kinds with the savings share', (
      tester,
    ) async {
      await show(tester);
      await scrollTo(tester, find.text('عدّل تقسيم الاستثمار'));
      await tester.tap(find.text('عدّل تقسيم الاستثمار'));
      await tester.pumpAndSettle();

      await typeIn(tester, 'دهب', '40');
      await typeIn(tester, 'صناديق استثمار', '30');
      await tester.pumpAndSettle();
      expect(find.textContaining('فاضل 30%'), findsOneWidget);
      await tapIn(tester, find.text('حطهم في حاجة تانية'));
      await tapIn(tester, find.text('احفظ'));

      final body = fake.planUpdates.single;
      expect(body['investmentPercent'], 50);
      expect(body['investmentSplit'], [
        {'kind': 'GOLD', 'percent': 40},
        {'kind': 'FUND', 'percent': 30},
        {'kind': 'OTHER', 'percent': 30},
      ]);
    });
  });
}
