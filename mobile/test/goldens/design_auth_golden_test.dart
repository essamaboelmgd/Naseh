@Tags(['golden'])
library;

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/routing/splash_screen.dart';
import 'package:naseh/core/theme/app_theme.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/auth/application/sign_in_methods.dart';
import 'package:naseh/features/auth/data/auth_models.dart';
import 'package:naseh/features/auth/data/onboarding_store.dart';
import 'package:naseh/features/auth/presentation/onboarding/onboarding_screen.dart';
import 'package:naseh/features/auth/presentation/setup/accounts_step.dart';
import 'package:naseh/features/auth/presentation/setup/ready_step.dart';
import 'package:naseh/features/auth/presentation/setup/salary_step.dart';
import 'package:naseh/features/auth/presentation/setup/sms_step.dart';
import 'package:naseh/features/auth/presentation/welcome_screen.dart';
import 'package:naseh/features/finance/data/finance_models.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/lock/presentation/biometric_screen.dart';
import 'package:naseh/features/lock/presentation/pin_setup_screen.dart';

import '../finance_fixtures.dart';
import '../helpers.dart';

class _PendingSession extends SessionController {
  @override
  Future<Session> build() => Future.any(const []);
}

/// The entry flow: splash, intro slides, sign-in, PIN, fingerprint and setup.
void main() {
  Future<void> show(
    WidgetTester tester,
    Widget screen, {
    List<Override> overrides = const [],
    bool dark = false,
  }) async {
    usePhoneScreen(tester);
    const statusBar = FakeViewPadding(top: 43 * 2);
    tester.view
      ..padding = statusBar
      ..viewPadding = statusBar;
    await tester.pumpWidget(testApp(screen, overrides: overrides, dark: dark));
    await tester.pumpAndSettle();
  }

  Future<void> expectGolden(String name) => expectLater(
    find.byType(MaterialApp),
    matchesGoldenFile('design_$name.png'),
  );

  testWidgets('A1 splash', (tester) async {
    await show(
      tester,
      const SplashScreen(),
      overrides: [sessionProvider.overrideWith(_PendingSession.new)],
    );
    await expectGolden('a1_splash');
  });

  for (final (name, taps) in [
    ('a2_onboarding_1', 0),
    ('a3_onboarding_2', 1),
    ('a4_onboarding_3', 2),
  ]) {
    testWidgets('$name slide', (tester) async {
      await show(tester, OnboardingScreen(onDone: () {}));
      for (var i = 0; i < taps; i++) {
        await tester.tap(find.byType(FilledButton));
        await tester.pumpAndSettle();
      }
      await expectGolden(name);
    });
  }

  List<Override> loginOverrides([SignInMethods methods = SignInMethods.all]) =>
      [
        onboardingSeenProvider.overrideWith((_) async => true),
        signInMethodsProvider.overrideWith((_) async => methods),
      ];

  testWidgets('A5 login', (tester) async {
    await show(tester, const WelcomeScreen(), overrides: loginOverrides());
    await expectGolden('a5_login');
  });

  testWidgets('A5 login without Google', (tester) async {
    await show(
      tester,
      const WelcomeScreen(),
      overrides: loginOverrides(const SignInMethods(google: false)),
    );
    await expectGolden('a5_login_google_off');
  });

  testWidgets('A5 login in dark mode', (tester) async {
    usePhoneScreen(tester);
    await tester.pumpWidget(
      ProviderScope(
        overrides: loginOverrides(),
        child: MaterialApp(
          debugShowCheckedModeBanner: false,
          theme: AppTheme.dark(),
          locale: const Locale('ar', 'EG'),
          supportedLocales: const [Locale('ar', 'EG')],
          localizationsDelegates: GlobalMaterialLocalizations.delegates,
          home: const WelcomeScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await expectGolden('a5_login_dark');
  });

  testWidgets('A6 PIN', (tester) async {
    await show(tester, const PinSetupScreen());
    for (final digit in ['1', '2']) {
      await tester.tap(find.text(digit));
      await tester.pumpAndSettle();
    }
    await expectGolden('a6_pin');
  });

  testWidgets('A7 biometric', (tester) async {
    await show(tester, const BiometricScreen());
    await expectGolden('a7_biometric');
  });

  testWidgets('A8 salary day', (tester) async {
    await show(
      tester,
      SalaryStep(salaryDay: 25, onPick: (_) {}, onNext: () {}, onBack: () {}),
    );
    await expectGolden('a8_salary');
  });

  FakeFinance setupInstitutions() => FakeFinance()
    ..institutionList = const [
      Institution(
        code: 'cib',
        name: 'CIB',
        kind: AccountKind.bank,
        currency: 'EGP',
      ),
      Institution(
        code: 'instapay',
        name: 'إنستاباي',
        kind: AccountKind.wallet,
        currency: 'EGP',
      ),
      Institution(
        code: 'vfcash',
        name: 'فودافون كاش',
        kind: AccountKind.wallet,
        currency: 'EGP',
      ),
      Institution(
        code: 'nbe',
        name: 'البنك الأهلي',
        kind: AccountKind.bank,
        currency: 'EGP',
      ),
    ];

  testWidgets('A9 accounts', (tester) async {
    final finance = setupInstitutions();
    final balances = {
      'cib': TextEditingController(text: '8,200'),
      'instapay': TextEditingController(text: '9,800'),
      'vfcash': TextEditingController(text: '3,150'),
      'cash': TextEditingController(text: '3,200'),
    };
    addTearDown(() {
      for (final controller in balances.values) {
        controller.dispose();
      }
    });
    await show(
      tester,
      AccountsStep(
        currency: 'EGP',
        selected: balances.keys.toSet(),
        balances: balances,
        locked: false,
        saving: false,
        error: null,
        onToggle: (_) {},
        onNext: () {},
        onBack: () {},
      ),
      overrides: [financeRepositoryProvider.overrideWithValue(finance)],
    );
    await expectGolden('a9_accounts');
  });

  testWidgets('A9 accounts in dark mode', (tester) async {
    final balances = {
      'cib': TextEditingController(text: '8,200'),
      'instapay': TextEditingController(text: '9,800'),
    };
    addTearDown(() {
      for (final controller in balances.values) {
        controller.dispose();
      }
    });
    await show(
      tester,
      AccountsStep(
        currency: 'EGP',
        selected: balances.keys.toSet(),
        balances: balances,
        locked: false,
        saving: false,
        error: null,
        onToggle: (_) {},
        onNext: () {},
        onBack: () {},
      ),
      overrides: [
        financeRepositoryProvider.overrideWithValue(setupInstitutions()),
      ],
      dark: true,
    );
    await expectGolden('a9_accounts_dark');
  });

  testWidgets('A10 message permission', (tester) async {
    await show(tester, SmsStep(onAllow: () {}, onSkip: () {}, onBack: () {}));
    await expectGolden('a10_sms');
  });

  testWidgets('A11 plan ready', (tester) async {
    await show(tester, ReadyStep(saving: false, error: null, onDone: () {}));
    await expectGolden('a11_ready');
  });
}
