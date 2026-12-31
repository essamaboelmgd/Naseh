@Tags(['golden'])
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/tour/app_tour.dart';

import '../tour_harness.dart';

const _stops = {
  'summary': 'صافي الشهر ده',
  'record': 'سجّل أي عملية',
  'record_inside': 'جوه شاشة التسجيل',
  'search': 'دوّر في عملياتك',
  'sections': 'كل حاجة في «الأقسام»',
  'sections_net_worth': 'ديونك واستثماراتك وثروتك',
  'settings_sms': 'تسجيل تلقائي من رسايل البنك',
};

/// Representative steps of the app tour: an anchored home step, the record
/// button, a centred explanation, another tab, the
/// sections hub and a settings row.
/// Regenerate with `flutter test test/goldens/app_tour_golden_test.dart --update-goldens`.
void main() {
  final titles = [for (final step in AppTourAnchors.steps) step.title];
  for (final MapEntry(key: name, value: title) in _stops.entries) {
    for (final dark in [false, true]) {
      final mode = dark ? 'dark' : 'light';
      testWidgets('app tour $name $mode', (tester) async {
        await pumpTourShell(tester, dark: dark, reduceMotion: true);
        await settleTour(tester);
        await tourForward(tester, titles.indexOf(title));

        await expectLater(
          find.byType(MaterialApp),
          matchesGoldenFile('app_tour_${name}_$mode.png'),
        );
      });
    }
  }
}
