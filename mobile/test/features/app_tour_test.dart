import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/core/format/format.dart';
import 'package:naseh/core/tour/app_tour.dart';
import 'package:naseh/features/plan/presentation/health_card.dart';
import 'package:naseh/features/plan/presentation/plan_intro.dart';
import 'package:naseh/features/sections/presentation/sections_screen.dart';
import 'package:naseh/features/settings/presentation/settings_screen.dart';

import '../tour_harness.dart';

final _steps = AppTourAnchors.steps;
final _titles = [for (final step in _steps) step.title];

int _indexOf(String title) => _titles.indexOf(title);

void main() {
  testWidgets('shows once on the first visit, starting with the welcome', (
    tester,
  ) async {
    final semantics = tester.ensureSemantics();
    await pumpTourShell(tester);
    await settleTour(tester);

    expect(find.text(_titles.first), findsOneWidget);
    expect(
      find.text('${formatCount(1)} / ${formatCount(_titles.length)}'),
      findsOneWidget,
    );
    expect(find.text('التالي'), findsOneWidget);
    expect(find.text('تخطّي'), findsOneWidget);
    expect(find.text('السابق'), findsNothing);
    expect(find.bySemanticsLabel('التالي'), findsOneWidget);
    semantics.dispose();
  });

  testWidgets('is a full tour of about twenty steps', (tester) async {
    expect(_steps.length, inInclusiveRange(15, 22));
    expect(_steps.last.title, 'جاهز تبدأ');
    expect(_steps[_indexOf('جوه شاشة التسجيل')].anchor, AppTourAnchors.record);
    expect(_steps[_indexOf('صحتك المالية')].anchor, isNotNull);
    expect(
      _steps[_indexOf('ديونك واستثماراتك وثروتك')].anchor,
      AppTourAnchors.netWorth,
    );
    expect(
      _steps[_indexOf('تسجيل تلقائي من رسايل البنك')].anchor,
      AppTourAnchors.settingsSms,
    );
  });

  testWidgets('does not show when already seen', (tester) async {
    await pumpTourShell(tester, seen: true);
    await settleTour(tester);

    expect(find.text(_titles.first), findsNothing);
    expect(find.text('التالي'), findsNothing);
  });

  testWidgets('leaves alone someone who came in through a link', (
    tester,
  ) async {
    final store = await pumpTourShell(tester, initialLocation: '/transactions');
    await settleTour(tester);

    expect(find.text('/transactions'), findsOneWidget);
    expect(find.text(_titles.first), findsNothing);
    expect(store.values[appTourSeenKey], isNull);
  });

  testWidgets('shows again when only the old tour was seen', (tester) async {
    expect(appTourSeenKey, 'naseh.appTourSeen.v3');

    await pumpTourShell(tester, oldSeenOnly: true);
    await settleTour(tester);

    expect(find.text(_titles.first), findsOneWidget);
  });

  testWidgets('next walks every step across tabs and settings, then stores', (
    tester,
  ) async {
    final store = await pumpTourShell(tester);
    await settleTour(tester);

    for (final (index, title) in _titles.indexed) {
      expect(find.text(title), findsAtLeastNWidgets(1), reason: title);
      switch (_steps[index].screen.name) {
        case 'transactions':
          expect(find.text('/transactions'), findsOneWidget, reason: title);
        case 'planning':
          expect(find.text('/planning/plan'), findsOneWidget, reason: title);
        case 'sections':
          expect(find.byType(SectionsScreen), findsOneWidget, reason: title);
          expect(find.text('/planning/plan'), findsNothing, reason: title);
        case 'assistant':
          expect(find.text('/assistant'), findsOneWidget, reason: title);
        case 'settings':
          expect(find.byType(SettingsScreen), findsOneWidget, reason: title);
        default:
          expect(find.text('open-settings'), findsOneWidget, reason: title);
      }
      final last = index == _titles.length - 1;
      expect(find.text('تخطّي'), last ? findsNothing : findsOneWidget);
      await tester.tap(find.text(last ? 'يلّا نبدأ' : 'التالي'));
      await settleTour(tester);
    }

    expect(find.text(_titles.last), findsNothing);
    expect(find.byType(SettingsScreen), findsNothing);
    expect(find.text('open-settings'), findsOneWidget);
    expect(store.values[appTourSeenKey], '1');
  });

  testWidgets('back returns to the previous step and its screen', (
    tester,
  ) async {
    await pumpTourShell(tester);
    await settleTour(tester);
    final transactions = _indexOf('دوّر في عملياتك');
    await tourForward(tester, transactions);
    expect(find.text('/transactions'), findsOneWidget);

    await tester.tap(find.text('السابق'));
    await settleTour(tester);

    expect(find.text(_titles[transactions - 1]), findsOneWidget);
    expect(find.text('open-settings'), findsOneWidget);
    expect(find.text('/transactions'), findsNothing);
  });

  testWidgets('back from the first settings step closes settings', (
    tester,
  ) async {
    await pumpTourShell(tester);
    await settleTour(tester);
    await tourForward(tester, _indexOf('أمانك'));
    expect(find.byType(SettingsScreen), findsOneWidget);

    await tester.tap(find.text('السابق'));
    await settleTour(tester);

    expect(find.byType(SettingsScreen), findsNothing);
    expect(find.text(_titles[_indexOf('أمانك') - 1]), findsOneWidget);
    expect(find.text('/assistant'), findsOneWidget);
  });

  testWidgets('the system back button goes back a step, then leaves', (
    tester,
  ) async {
    final store = await pumpTourShell(tester);
    await settleTour(tester);
    await tourForward(tester);
    expect(find.text(_titles[1]), findsOneWidget);

    await tester.binding.handlePopRoute();
    await settleTour(tester);
    expect(find.text(_titles.first), findsOneWidget);

    await tester.binding.handlePopRoute();
    await settleTour(tester);
    expect(find.text(_titles.first), findsNothing);
    expect(store.values[appTourSeenKey], '1');
  });

  testWidgets('skip closes the tour from any screen and stores it', (
    tester,
  ) async {
    final store = await pumpTourShell(tester);
    await settleTour(tester);
    await tourForward(tester, _indexOf('أمانك'));

    await tester.tap(find.text('تخطّي'));
    await settleTour(tester);

    expect(find.text('أمانك'), findsNothing);
    expect(find.byType(SettingsScreen), findsNothing);
    expect(store.values[appTourSeenKey], '1');
  });

  testWidgets('a step whose target is missing explains itself in a card', (
    tester,
  ) async {
    await pumpTourShell(tester);
    await settleTour(tester);
    final bell = _indexOf('التنبيهات');
    await tourForward(tester, bell);

    expect(find.text('التنبيهات'), findsOneWidget);
    final center = tester.getCenter(find.text('التنبيهات'));
    expect(center.dy, inInclusiveRange(250, 600));
    await tourForward(tester);
    expect(find.text(_titles[bell + 1]), findsOneWidget);
  });

  testWidgets('health step points at the score card', (tester) async {
    await pumpTourShell(tester);
    await settleTour(tester);
    await tourForward(tester, _indexOf('صحتك المالية'));
    expect(find.byType(HealthCard), findsOneWidget);
    expect(PlanTourAnchors.health.currentContext, isNotNull);
    expect(find.text('دي خطتك المالية'), findsNothing);
  });

  testWidgets('the hub comes before the plan and its steps have targets', (
    tester,
  ) async {
    final screens = [for (final step in _steps) step.screen.name];
    expect(screens.indexOf('sections'), lessThan(screens.indexOf('planning')));
    await pumpTourShell(tester);
    await settleTour(tester);
    var passed = 0;
    for (final (index, step) in _steps.indexed) {
      if (step.screen.location == null) continue;
      await tourForward(tester, index - passed);
      passed = index;
      final target = step.anchor!.currentContext!;
      final rect =
          (target.findRenderObject()! as RenderBox).localToGlobal(Offset.zero) &
          target.size!;
      expect(
        (Offset.zero & const Size(390, 844)).contains(rect.center),
        isTrue,
        reason: step.title,
      );
    }
  });

  testWidgets('works without animation when reduced motion is on', (
    tester,
  ) async {
    await pumpTourShell(tester, reduceMotion: true);
    await settleTour(tester);

    await tourForward(tester);

    expect(find.text(_titles[1]), findsOneWidget);
  });

  testWidgets('settings replays the full tour from the first step', (
    tester,
  ) async {
    await pumpTourShell(tester, seen: true);
    await tester.tap(find.text('open-settings'));
    await tester.pumpAndSettle();

    final row = find.text('جولة في التطبيق');
    await tester.scrollUntilVisible(row, 200);
    await tester.ensureVisible(row);
    await tester.pumpAndSettle();
    await tester.tap(row);
    await settleTour(tester);

    expect(find.byType(SettingsScreen), findsNothing);
    expect(find.text(_titles.first), findsOneWidget);
    expect(find.text('التالي'), findsOneWidget);
  });
}
