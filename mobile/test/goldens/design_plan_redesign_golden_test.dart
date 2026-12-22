@Tags(['golden'])
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/storage/secure_store.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/home/presentation/home_shell.dart';
import 'package:naseh/features/plan/presentation/plan_screen.dart';

import '../design_plan_fixtures.dart';
import '../finance_fixtures.dart';
import '../goal_fixtures.dart';
import '../helpers.dart';

/// The redesigned plan page (owner voice notes #6, #22, #31, #32, #37) and its
/// split and investment sheets, light and dark.
/// Regenerate with `flutter test test/goldens/design_plan_redesign_golden_test.dart --update-goldens`.
void main() {
  Future<void> show(
    WidgetTester tester, {
    FakeFinance? finance,
    bool dark = false,
    bool introSeen = true,
    double height = 844,
  }) async {
    usePhoneScreen(tester);
    tester.view.physicalSize = Size(390, height) * 2;
    const statusBar = FakeViewPadding(top: 43 * 2);
    tester.view
      ..padding = statusBar
      ..viewPadding = statusBar;
    final store = MemorySecureStore();
    if (introSeen) store.values['naseh.planIntroSeen'] = '1';
    await tester.pumpWidget(
      testApp(
        Scaffold(
          extendBody: true,
          body: const PlanScreen(),
          bottomNavigationBar: NasehBottomNav(
            current: 2,
            onSelect: (_) {},
            onRecord: () {},
          ),
        ),
        dark: dark,
        overrides: [
          meProvider.overrideWithValue(testMe(name: 'عمر')),
          financeRepositoryProvider.overrideWithValue(
            finance ?? DesignPlanFinance(),
          ),
          secureStoreProvider.overrideWithValue(store),
        ],
      ),
    );
    await tester.pumpAndSettle();
  }

  Future<void> expectGolden(String name) => expectLater(
    find.byType(MaterialApp),
    matchesGoldenFile('design_x_plan_$name.png'),
  );

  Future<void> open(WidgetTester tester, String label) async {
    final target = find.text(label);
    await tester.scrollUntilVisible(
      target,
      300,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.ensureVisible(target);
    await tester.pumpAndSettle();
    await tester.tap(target);
    await tester.pumpAndSettle();
  }

  DesignPlanFinance customSplit() => DesignPlanFinance(
    plan: planJson(
      allocation: {
        'essentials': 45,
        'wants': 20,
        'savings': 10,
        'investments': 15,
        'debts': 10,
      },
      buckets: [
        for (final (key, percent, planned, spent, status) in [
          ('ESSENTIALS', 45, 540000, 480000, 'ON_TRACK'),
          ('WANTS', 20, 240000, 260000, 'OVER'),
          ('SAVINGS', 10, 120000, 60000, 'BEHIND'),
          ('INVESTMENTS', 15, 180000, 100000, 'BEHIND'),
          ('DEBTS', 10, 120000, 120000, 'ON_TRACK'),
        ])
          {
            'key': key,
            'percent': percent,
            'planned': planned,
            'spent': spent,
            'status': status,
          },
      ],
      investment: {
        'source': 'INVESTMENTS_BUCKET',
        'percentOfSavings': 0,
        'planned': 180000,
        'remainingSavings': 120000,
        'split': [
          {'kind': 'GOLD', 'percent': 40, 'amount': 72000},
          {'kind': 'FUND', 'percent': 35, 'amount': 63000},
          {'kind': 'CERTIFICATE', 'percent': 25, 'amount': 45000},
        ],
      },
      investmentSplit: [
        {'kind': 'GOLD', 'percent': 40},
        {'kind': 'FUND', 'percent': 35},
        {'kind': 'CERTIFICATE', 'percent': 25},
      ],
    ),
  );

  for (final dark in [false, true]) {
    final suffix = dark ? '_dark' : '';

    testWidgets('plan page with a custom split$suffix', (tester) async {
      await show(tester, finance: customSplit(), dark: dark, height: 2500);
      await expectGolden('redesign$suffix');
    });

    testWidgets('first visit explainer$suffix', (tester) async {
      await show(tester, dark: dark, introSeen: false);
      await expectGolden('intro$suffix');
    });

    testWidgets('split choices$suffix', (tester) async {
      await show(tester, dark: dark, height: 1200);
      await open(tester, 'غيّر طريقة التوزيع');
      await expectGolden('split_sheet$suffix');
    });

    testWidgets('custom split editor$suffix', (tester) async {
      await show(tester, finance: customSplit(), dark: dark, height: 1500);
      await open(tester, 'غيّر طريقة التوزيع');
      await tester.pump(const Duration(milliseconds: 400));
      await tester.pumpAndSettle();
      await expectGolden('split_custom$suffix');
    });

    testWidgets('investment split$suffix', (tester) async {
      await show(tester, finance: customSplit(), dark: dark, height: 1200);
      await open(tester, 'عدّل تقسيم الاستثمار');
      await tester.pump(const Duration(milliseconds: 400));
      await tester.pumpAndSettle();
      await expectGolden('investment_sheet$suffix');
    });
  }
}
