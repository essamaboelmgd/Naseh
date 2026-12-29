@Tags(['golden'])
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/features/waitlist/data/waitlist_repository.dart';
import 'package:naseh/features/waitlist/presentation/waitlist_screen.dart';

import '../helpers.dart';

/// The waitlist form and its confirmation, light and dark.
void main() {
  Future<void> show(
    WidgetTester tester,
    Widget screen, {
    required bool dark,
  }) async {
    usePhoneScreen(tester);
    await tester.pumpWidget(testApp(screen, dark: dark));
    await tester.pumpAndSettle();
  }

  Future<void> expectGolden(String name) => expectLater(
    find.byType(MaterialApp),
    matchesGoldenFile('design_$name.png'),
  );

  for (final dark in [false, true]) {
    final suffix = dark ? '_dark' : '';
    testWidgets('waitlist form${dark ? ' in dark mode' : ''}', (tester) async {
      await show(
        tester,
        const WaitlistScreen(initialPhone: '01012345678'),
        dark: dark,
      );
      await tester.enterText(
        find.byKey(const Key('waitlist-name')),
        'منى خالد',
      );
      await tester.pump();
      await expectGolden('waitlist$suffix');
    });

    testWidgets('waitlist joined${dark ? ' in dark mode' : ''}', (
      tester,
    ) async {
      await show(
        tester,
        const WaitlistJoined(
          place: WaitlistPlace(position: 128, founder: true),
        ),
        dark: dark,
      );
      await expectGolden('waitlist_joined$suffix');
    });
  }
}
