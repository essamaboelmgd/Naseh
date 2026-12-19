@Tags(['golden'])
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/features/organizer/data/organizer_repository.dart';
import 'package:naseh/features/organizer/presentation/organizer_screen.dart';

import '../features/organizer/organizer_fixture.dart';
import '../helpers.dart';

void main() {
  testWidgets('F5 tasks and appointments', (tester) async {
    usePhoneScreen(tester);
    const status = FakeViewPadding(top: 86);
    tester.view
      ..padding = status
      ..viewPadding = status;
    await tester.pumpWidget(
      testApp(
        const OrganizerScreen(clock: organizerNow),
        overrides: [
          organizerRepositoryProvider.overrideWithValue(
            OrganizerRepository(OrganizerTestApi()),
          ),
        ],
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('2 من 4'), findsOneWidget);
    await expectLater(
      find.byType(MaterialApp),
      matchesGoldenFile('design_f5_organizer.png'),
    );
  });
}
