import 'package:flutter_test/flutter_test.dart';

import '../tour_harness.dart';

const _titles = [
  'ملخص فلوسك',
  'حساباتك',
  'سجّل أي عملية',
  'خطتك المالية',
  'اسأل ناصح',
];

void main() {
  testWidgets('shows once on the first visit and starts with the summary', (
    tester,
  ) async {
    await pumpTourShell(tester);

    expect(find.text(_titles.first), findsOneWidget);
    expect(find.text('التالي'), findsOneWidget);
    expect(find.text('تخطي'), findsOneWidget);
  });

  testWidgets('does not show when already seen', (tester) async {
    await pumpTourShell(tester, seen: true);

    expect(find.text(_titles.first), findsNothing);
    expect(find.text('التالي'), findsNothing);
  });

  testWidgets('next walks every step and the last one finishes and stores', (
    tester,
  ) async {
    final store = await pumpTourShell(tester);

    for (final title in _titles) {
      expect(find.text(title), findsOneWidget);
      final last = title == _titles.last;
      expect(find.text('تخطي'), last ? findsNothing : findsOneWidget);
      await tester.tap(find.text(last ? 'يلا نبدأ' : 'التالي'));
      await tester.pumpAndSettle();
    }

    expect(find.text(_titles.last), findsNothing);
    expect(store.values['naseh.appTourSeen'], '1');
  });

  testWidgets('skip closes the tour and stores that it was seen', (
    tester,
  ) async {
    final store = await pumpTourShell(tester);

    await tester.tap(find.text('تخطي'));
    await tester.pumpAndSettle();

    expect(find.text(_titles.first), findsNothing);
    expect(store.values['naseh.appTourSeen'], '1');
  });

  testWidgets('works without animation when reduced motion is on', (
    tester,
  ) async {
    await pumpTourShell(tester, reduceMotion: true);

    await tester.tap(find.text('التالي'));
    await tester.pump();
    await tester.pump();

    expect(find.text(_titles[1]), findsOneWidget);
  });

  testWidgets('settings replays the tour after it was seen', (tester) async {
    await pumpTourShell(tester, seen: true);
    await tester.tap(find.text('open-settings'));
    await tester.pumpAndSettle();

    final row = find.text('جولة في التطبيق');
    await tester.scrollUntilVisible(row, 200);
    await tester.ensureVisible(row);
    await tester.pumpAndSettle();
    await tester.tap(row);
    await tester.pumpAndSettle();

    expect(find.text(_titles.first), findsOneWidget);
    expect(find.text('التالي'), findsOneWidget);
  });
}
