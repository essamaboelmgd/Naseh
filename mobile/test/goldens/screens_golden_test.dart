@Tags(['golden'])
library;

import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/auth/presentation/phone_screen.dart';
import 'package:naseh/features/auth/presentation/welcome_screen.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/home/presentation/home_screen.dart';
import 'package:naseh/features/lock/presentation/pin_setup_screen.dart';
import 'package:naseh/features/subscription/data/subscription_models.dart';
import 'package:naseh/features/subscription/presentation/plan_card.dart';

import '../finance_fixtures.dart';
import '../helpers.dart';

/// Phone-sized renders of the phase 1 screens. Regenerate with
/// `flutter test --update-goldens --tags golden` after an intended design change.
void main() {
  Future<void> phone(WidgetTester tester) async {
    tester.view
      ..physicalSize = const Size(390, 844) * 2
      ..devicePixelRatio = 2;
    addTearDown(tester.view.reset);
  }

  testWidgets('welcome', (tester) async {
    await phone(tester);
    await tester.pumpWidget(testApp(const WelcomeScreen()));
    await expectLater(
      find.byType(WelcomeScreen),
      matchesGoldenFile('welcome.png'),
    );
  });

  testWidgets('phone number', (tester) async {
    await phone(tester);
    await tester.pumpWidget(testApp(const PhoneScreen()));
    await tester.pump();
    await expectLater(find.byType(PhoneScreen), matchesGoldenFile('phone.png'));
  });

  testWidgets('create PIN', (tester) async {
    await phone(tester);
    await tester.pumpWidget(testApp(const PinSetupScreen()));
    await expectLater(
      find.byType(PinSetupScreen),
      matchesGoldenFile('pin_setup.png'),
    );
  });

  testWidgets('home on the free plan', (tester) async {
    await phone(tester);
    await tester.pumpWidget(
      testApp(
        HomeScreen(clock: () => DateTime(2026, 12, 14, 9)),
        overrides: [
          meProvider.overrideWithValue(testMe()),
          financeRepositoryProvider.overrideWithValue(
            FakeFinance(dashboard: emptyDashboardJson()),
          ),
        ],
      ),
    );
    await tester.pumpAndSettle();
    await expectLater(
      find.byType(HomeScreen),
      matchesGoldenFile('home_free.png'),
    );
  });

  testWidgets('current plan during a trial', (tester) async {
    await phone(tester);
    final trial = Subscription(
      planCode: PlanCode.premium,
      status: SubscriptionStatus.trialing,
      currentPeriodEnd: DateTime.now().add(const Duration(days: 7)),
      cancelAtPeriodEnd: false,
      trialAvailable: false,
      limits: freeLimits,
    );
    await tester.pumpWidget(
      testApp(
        const Scaffold(
          body: Padding(padding: EdgeInsets.all(20), child: CurrentPlanCard()),
        ),
        overrides: [meProvider.overrideWithValue(testMe(subscription: trial))],
      ),
    );
    expect(find.textContaining('فاضل 7 أيام'), findsOneWidget);
  });
}
