@Tags(['golden'])
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../tour_harness.dart';

/// One coach-mark step of the app tour (the record button), light and dark.
/// Regenerate with `flutter test test/goldens/app_tour_golden_test.dart --update-goldens`.
void main() {
  for (final dark in [false, true]) {
    testWidgets('app tour record step ${dark ? 'dark' : 'light'}', (
      tester,
    ) async {
      await pumpTourShell(tester, dark: dark, reduceMotion: true);
      for (var i = 0; i < 2; i++) {
        await tester.tap(find.text('التالي'));
        await tester.pumpAndSettle();
      }

      await expectLater(
        find.byType(MaterialApp),
        matchesGoldenFile('app_tour_${dark ? 'dark' : 'light'}.png'),
      );
    });
  }
}
