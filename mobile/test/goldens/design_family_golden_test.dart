@Tags(['golden'])
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/features/family/data/family_repository.dart';
import 'package:naseh/features/family/presentation/family_screen.dart';

import '../features/family/family_fixture.dart';
import '../helpers.dart';

void main() {
  testWidgets('F3 family budget', (tester) async {
    usePhoneScreen(tester);
    const status = FakeViewPadding(top: 86);
    tester.view
      ..padding = status
      ..viewPadding = status;
    await tester.pumpWidget(
      testApp(
        const FamilyScreen(clock: familyNow),
        overrides: [
          familyRepositoryProvider.overrideWithValue(
            FamilyRepository(FamilyTestApi(family: familyFixture())),
          ),
        ],
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('عيلة عصام'), findsOneWidget);
    await expectLater(
      find.byType(MaterialApp),
      matchesGoldenFile('design_f3_family.png'),
    );
  });
}
