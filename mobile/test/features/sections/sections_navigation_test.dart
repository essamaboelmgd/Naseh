import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/routing/open_route.dart';
import 'package:naseh/features/accounts/presentation/accounts_screen.dart';
import 'package:naseh/features/budgets/presentation/budgets_screen.dart';
import 'package:naseh/features/capture/presentation/capture_flow.dart';
import 'package:naseh/features/categories/presentation/categories_screen.dart';
import 'package:naseh/features/daily_review/presentation/daily_review_screen.dart';
import 'package:naseh/features/debts/presentation/debts_screen.dart';
import 'package:naseh/features/family/presentation/family_screen.dart';
import 'package:naseh/features/goals/presentation/goals_screen.dart';
import 'package:naseh/features/gold/presentation/gold_screen.dart';
import 'package:naseh/features/habits/presentation/habits_screen.dart';
import 'package:naseh/features/home/presentation/home_screen.dart';
import 'package:naseh/features/home/presentation/home_shell.dart';
import 'package:naseh/features/investments/presentation/investments_screen.dart';
import 'package:naseh/features/networth/presentation/net_worth_screen.dart';
import 'package:naseh/features/notifications/application/notification_route.dart';
import 'package:naseh/features/organizer/presentation/organizer_screen.dart';
import 'package:naseh/features/plan/presentation/plan_screen.dart';
import 'package:naseh/features/recurring/presentation/obligations_screen.dart';
import 'package:naseh/features/sections/application/app_sections.dart';
import 'package:naseh/features/sections/presentation/sections_screen.dart';
import 'package:naseh/features/settings/presentation/settings_screen.dart';
import 'package:naseh/features/splits/presentation/splits_screen.dart';
import 'package:naseh/features/telegram/presentation/telegram_screen.dart';

import '../../app_harness.dart';

const _pages = <String, Type>{
  'plan': PlanScreen,
  'accounts': AccountsScreen,
  'budgets': BudgetsScreen,
  'obligations': ObligationsScreen,
  'goals': GoalsScreen,
  'net-worth': NetWorthScreen,
  'investments': InvestmentsScreen,
  'gold': GoldScreen,
  'debts': DebtsScreen,
  'splits': SplitsScreen,
  'family': FamilyScreen,
  'habits': HabitsScreen,
  'tasks': OrganizerScreen,
  'daily-review': DailyReviewScreen,
  'capture': CaptureHub,
  'categories': CategoriesScreen,
  'telegram': TelegramScreen,
  'settings': SettingsScreen,
};

Finder _tab(String label) => find.descendant(
  of: find.byType(NasehBottomNav),
  matching: find.text(label),
);

void main() {
  final sections = [
    planSection,
    for (final group in sectionGroups) ...group.sections,
  ];

  test('the navigation test covers every tile', () {
    expect(_pages.keys.toSet(), {for (final section in sections) section.id});
  });

  for (final section in sections) {
    testWidgets(
      '${section.id}: opens from the hub and its back button returns',
      (tester) async {
        await pumpRealApp(tester);
        await tester.tap(_tab('الأقسام'));
        await tester.pumpAndSettle();
        expect(find.byType(SectionsScreen), findsOneWidget);
        expect(find.byTooltip('رجوع'), findsNothing);

        final tile = find.descendant(
          of: find.byType(SectionsScreen),
          matching: find.text(section.label),
        );
        await tester.ensureVisible(tile);
        await tester.pumpAndSettle();
        await tester.tap(tile);
        await tester.pumpAndSettle();
        expect(find.byType(_pages[section.id]!), findsOneWidget);
        expect(find.byType(SectionsScreen), findsNothing);

        expect(find.byTooltip('رجوع').hitTestable(), findsOneWidget);
        await tester.tap(find.byTooltip('رجوع'));
        await tester.pumpAndSettle();
        expect(find.byType(_pages[section.id]!), findsNothing);
        expect(find.byType(SectionsScreen), findsOneWidget);
      },
    );
  }

  testWidgets('system back goes from the plan to the hub, then to Home', (
    tester,
  ) async {
    await pumpRealApp(tester, at: '/planning/plan');
    expect(find.byType(PlanScreen), findsOneWidget);

    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(find.byType(SectionsScreen), findsOneWidget);

    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(find.byType(HomeScreen), findsOneWidget);
  });

  testWidgets('pressing the tab again returns to the hub', (tester) async {
    await pumpRealApp(tester, at: '/planning/plan');
    await tester.tap(_tab('الأقسام'));
    await tester.pumpAndSettle();
    expect(find.byType(SectionsScreen), findsOneWidget);
    expect(find.byType(PlanScreen), findsNothing);
  });

  testWidgets('safe to spend on Home opens the plan and back returns Home', (
    tester,
  ) async {
    await pumpRealApp(tester);
    final card = find.text('تقدر تصرف النهارده');
    await tester.ensureVisible(card);
    await tester.pumpAndSettle();
    await tester.tap(card);
    await tester.pumpAndSettle();
    expect(find.byType(PlanScreen), findsOneWidget);

    await tester.tap(find.byTooltip('رجوع'));
    await tester.pumpAndSettle();
    expect(find.byType(HomeScreen), findsOneWidget);
  });

  testWidgets('a plan notification opens the plan with the hub behind it', (
    tester,
  ) async {
    for (final link in ['/plan', '/planning']) {
      expect(notificationRoute(link), '/planning/plan');
    }
    final router = await pumpRealApp(tester);
    openRoute(router, notificationRoute('/plan')!);
    await tester.pumpAndSettle();
    expect(find.byType(PlanScreen), findsOneWidget);
    await tester.tap(find.byTooltip('رجوع'));
    await tester.pumpAndSettle();
    expect(find.byType(SectionsScreen), findsOneWidget);
  });

  testWidgets('searching opens a page and comes back to the whole list', (
    tester,
  ) async {
    await pumpRealApp(tester, at: '/planning');
    await tester.enterText(find.byType(TextField), 'عادات');
    await tester.pumpAndSettle();
    expect(find.text('العادات'), findsOneWidget);
    expect(find.text('الدهب'), findsNothing);
    expect(find.text('خطتك المالية'), findsNothing);

    await tester.tap(find.text('العادات'));
    await tester.pumpAndSettle();
    expect(find.byType(HabitsScreen), findsOneWidget);
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(find.text('الدهب'), findsOneWidget);
  });

  testWidgets('a search without a match says so and can be cleared', (
    tester,
  ) async {
    await pumpRealApp(tester, at: '/planning');
    await tester.enterText(find.byType(TextField), 'كوشري');
    await tester.pumpAndSettle();
    expect(find.text('مفيش قسم بالاسم ده'), findsOneWidget);

    await tester.tap(find.text('كل الأقسام'));
    await tester.pumpAndSettle();
    expect(find.text('مفيش قسم بالاسم ده'), findsNothing);
    expect(find.text('الدهب'), findsOneWidget);
  });
}
