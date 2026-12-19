@Tags(['golden'])
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/features/daily_review/data/daily_review_repository.dart';
import 'package:naseh/features/daily_review/presentation/daily_review_screen.dart';
import 'package:naseh/features/notifications/data/notifications_repository.dart';
import 'package:naseh/features/notifications/presentation/notifications_screen.dart';

import '../features/daily_review/phase10_fixture.dart';
import '../helpers.dart';

DateTime _clock() => DateTime(2026, 12, 18, 12);

void main() {
  for (final (name, screen) in [
    ('f1_daily_review', const DailyReviewScreen()),
    ('f2_notifications', const NotificationsScreen(clock: _clock)),
  ]) {
    testWidgets('Figma $name', (tester) async {
      usePhoneScreen(tester);
      const status = FakeViewPadding(top: 43 * 2, bottom: 22 * 2);
      tester.view
        ..padding = status
        ..viewPadding = status;
      final api = Phase10Api();
      await tester.pumpWidget(
        testApp(
          screen,
          overrides: [
            dailyReviewRepositoryProvider.overrideWithValue(
              DailyReviewRepository(api),
            ),
            notificationsRepositoryProvider.overrideWithValue(
              NotificationsRepository(api),
            ),
          ],
        ),
      );
      await tester.pumpAndSettle();
      await expectLater(
        find.byType(MaterialApp),
        matchesGoldenFile('design_$name.png'),
      );
    });
  }
}
