import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:naseh/app.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/core/routing/app_router.dart';
import 'package:naseh/core/storage/secure_store.dart';
import 'package:naseh/features/auth/data/auth_models.dart';
import 'package:naseh/features/auth/data/auth_repository.dart';
import 'package:naseh/features/auth/data/google_identity.dart';
import 'package:naseh/features/lock/data/biometrics.dart';
import 'package:naseh/features/lock/data/pin_hasher.dart';
import 'package:naseh/features/lock/data/pin_store.dart';

import '../helpers.dart';

class MockAuthRepository extends Mock implements AuthRepository {}

class FakeGoogleIdentity implements GoogleIdentityClient {
  FakeGoogleIdentity({
    this.configured = true,
    this.token = 'test-google-id-token',
  });
  @override
  final bool configured;
  final String? token;
  int calls = 0;
  @override
  Future<String?> authenticate() async {
    calls++;
    return token;
  }
}

/// Skips the slow hash so widget tests stay inside fake time.
class PlainHasher extends PinHasher {
  const PlainHasher();

  @override
  Future<String> hash(String pin) async => 'plain:$pin';

  @override
  Future<bool> verify(String pin, String stored) async =>
      stored == 'plain:$pin';
}

void main() {
  late MockAuthRepository auth;
  late MemorySecureStore storage;

  Widget app({GoogleIdentityClient? google}) => ProviderScope(
    overrides: [
      authRepositoryProvider.overrideWithValue(auth),
      if (google != null) googleIdentityProvider.overrideWithValue(google),
      secureStoreProvider.overrideWithValue(storage),
      biometricsProvider.overrideWithValue(FakeBiometrics()),
      pinStoreProvider.overrideWithValue(
        PinStore(storage, const PlainHasher()),
      ),
    ],
    child: const NasehApp(),
  );

  Future<void> typePin(WidgetTester tester, String pin) async {
    for (final digit in pin.split('')) {
      await tester.tap(find.text(digit).last);
      await tester.pump();
    }
    await tester.pumpAndSettle();
  }

  setUp(() {
    auth = MockAuthRepository();
    storage = MemorySecureStore();
    when(() => auth.sessionExpired).thenAnswer((_) => const Stream.empty());
    when(() => auth.restore()).thenAnswer((_) async => false);
    when(() => auth.signInMethods()).thenAnswer((_) async => SignInMethods.all);
  });

  testWidgets('a new user signs in, creates a PIN and lands on home', (
    tester,
  ) async {
    usePhoneScreen(tester);
    when(() => auth.requestCode('01012345678')).thenAnswer(
      (_) async => const CodeSent(phone: '+201012345678', resendInSeconds: 60),
    );
    when(
      () => auth.verifyCode('+201012345678', '123456'),
    ).thenAnswer((_) async {});
    when(() => auth.me()).thenAnswer((_) async => testMe());

    await tester.pumpWidget(app());
    await tester.pumpAndSettle();
    for (final label in ['التالي', 'التالي', 'يلا نبدأ']) {
      await tester.tap(find.text(label));
      await tester.pumpAndSettle();
    }
    expect(storage.values['naseh.onboardingSeen'], '1');

    await tester.enterText(find.byKey(const Key('phone-field')), '01012345678');
    await tester.pump();
    await tester.tap(find.text('ابعتلي كود'));
    await tester.pumpAndSettle();

    expect(find.text('اكتب الكود'), findsOneWidget);
    expect(find.textContaining('010 1234 5678'), findsOneWidget);

    await tester.enterText(find.byKey(const Key('code-input')), '123456');
    await tester.pumpAndSettle();
    verify(() => auth.verifyCode('+201012345678', '123456')).called(1);

    expect(find.text('اعمل رمز سري'), findsOneWidget);
    await typePin(tester, '482913');
    expect(find.text('اكتبه تاني للتأكيد'), findsOneWidget);
    await typePin(tester, '482913');

    // The home header greets with the name's initial.
    expect(find.text('م'), findsOneWidget);
    expect(find.text('ابدأ التجربة المجانية'), findsOneWidget);
    expect(storage.values['naseh.pin'], 'plain:482913');
  });

  testWidgets('a wrong code shows the attempts left and clears the boxes', (
    tester,
  ) async {
    usePhoneScreen(tester);
    when(() => auth.requestCode(any())).thenAnswer(
      (_) async => const CodeSent(phone: '+201012345678', resendInSeconds: 60),
    );
    when(() => auth.verifyCode(any(), any())).thenThrow(
      const ApiException(400, 'OTP_INVALID', {'remainingAttempts': 4}),
    );

    storage.values['naseh.onboardingSeen'] = '1';
    await tester.pumpWidget(app());
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('phone-field')), '01012345678');
    await tester.pump();
    await tester.tap(find.text('ابعتلي كود'));
    await tester.pumpAndSettle();

    await tester.enterText(find.byKey(const Key('code-input')), '000000');
    await tester.pumpAndSettle();

    expect(find.text('الكود غلط. فاضلك 4 محاولات.'), findsOneWidget);
    expect(
      tester
          .widget<TextField>(find.byKey(const Key('code-input')))
          .controller!
          .text,
      isEmpty,
    );

    await tester.pumpWidget(const SizedBox());
  });

  testWidgets(
    'Google is hidden when this build has no client ID, even if the server offers it',
    (tester) async {
      usePhoneScreen(tester);
      storage.values['naseh.onboardingSeen'] = '1';
      await tester.pumpWidget(
        app(google: FakeGoogleIdentity(configured: false)),
      );
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('phone-field')), findsOneWidget);
      expect(find.text('كمّل بـ Google'), findsNothing);
    },
  );

  testWidgets(
    'Google server disabled and cancellation never submit a session',
    (tester) async {
      usePhoneScreen(tester);
      storage.values['naseh.onboardingSeen'] = '1';
      final google = FakeGoogleIdentity(token: null);
      when(() => auth.googleEnabled()).thenAnswer((_) async => false);
      await tester.pumpWidget(app(google: google));
      await tester.pumpAndSettle();
      await tester.tap(find.text('كمّل بـ Google'));
      await tester.pumpAndSettle();
      expect(google.calls, 0);
      when(() => auth.googleEnabled()).thenAnswer((_) async => true);
      await tester.tap(find.text('كمّل بـ Google'));
      await tester.pumpAndSettle();
      expect(google.calls, 1);
      verifyNever(() => auth.googleLogin(any()));
    },
  );

  testWidgets('Google submits its ID token and retries with TOTP', (
    tester,
  ) async {
    usePhoneScreen(tester);
    storage.values['naseh.onboardingSeen'] = '1';
    final google = FakeGoogleIdentity();
    when(() => auth.googleEnabled()).thenAnswer((_) async => true);
    when(
      () => auth.googleLogin(google.token!),
    ).thenThrow(const ApiException(401, 'TOTP_REQUIRED'));
    when(
      () => auth.googleLogin(google.token!, totp: '123456'),
    ).thenAnswer((_) async {});
    when(() => auth.me()).thenAnswer((_) async => testMe());
    await tester.pumpWidget(app(google: google));
    await tester.pumpAndSettle();
    await tester.tap(find.text('كمّل بـ Google'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 350));
    expect(find.text('رمز المصادقة'), findsOneWidget);
    await tester.enterText(find.byType(TextField).last, '123456');
    await tester.pump();
    await tester.tap(find.text('تأكيد'));
    await tester.pumpAndSettle();
    verify(() => auth.googleLogin(google.token!, totp: '123456')).called(1);
    expect(google.calls, 1);
    expect(find.text('اعمل رمز سري'), findsOneWidget);
  });

  testWidgets('link Google and verified contacts stays in the existing session', (
    tester,
  ) async {
    usePhoneScreen(tester);
    storage.values['naseh.pin'] = 'plain:482913';
    final google = FakeGoogleIdentity();
    when(() => auth.restore()).thenAnswer((_) async => true);
    when(() => auth.me()).thenAnswer((_) async => testMe());
    when(() => auth.googleEnabled()).thenAnswer((_) async => true);
    when(() => auth.linkGoogle(google.token!)).thenAnswer((_) async {});
    when(() => auth.requestEmail('new@example.com')).thenAnswer((_) async {});
    when(
      () => auth.linkEmail('new@example.com', '123456'),
    ).thenAnswer((_) async {});
    when(() => auth.requestCode('01011111111')).thenAnswer(
      (_) async => const CodeSent(phone: '+201011111111', resendInSeconds: 60),
    );
    when(
      () => auth.linkPhone('+201011111111', '654321'),
    ).thenAnswer((_) async {});
    await tester.pumpWidget(app(google: google));
    await tester.pumpAndSettle();
    await typePin(tester, '482913');
    final container = ProviderScope.containerOf(
      tester.element(find.byType(NasehApp)),
    );
    unawaited(container.read(routerProvider).push('/settings/identities'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('اربط حساب Google'));
    await tester.pumpAndSettle();
    expect(find.text('تم ربط حساب Google.'), findsOneWidget);
    verify(() => auth.linkGoogle(google.token!)).called(1);
    await tester.tap(find.text('اربط بريد إلكتروني'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).first, 'new@example.com');
    await tester.pump();
    await tester.tap(find.text('ابعت الكود'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).last, '123456');
    await tester.pump();
    await tester.tap(find.text('تأكيد الربط'));
    await tester.pumpAndSettle();
    verify(() => auth.linkEmail('new@example.com', '123456')).called(1);
    expect(
      find.text('طرق الدخول المرتبطة'),
      findsOneWidget,
      reason:
          'Route: ${container.read(routerProvider).routeInformationProvider.value.uri}',
    );
    await tester.scrollUntilVisible(find.text('غيّر رقم الموبايل'), 150);
    await tester.tap(find.text('غيّر رقم الموبايل'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).first, '01011111111');
    await tester.pump();
    await tester.tap(find.text('ابعت الكود'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).last, '654321');
    await tester.pump();
    await tester.tap(find.text('تأكيد الربط'));
    await tester.pumpAndSettle();
    verify(() => auth.linkPhone('+201011111111', '654321')).called(1);
    verifyNever(() => auth.verifyEmail(any(), any()));
    verifyNever(() => auth.verifyCode(any(), any()));
    verifyNever(() => auth.googleLogin(any()));
    expect(find.text('طرق الدخول المرتبطة'), findsOneWidget);
  });

  testWidgets(
    'a contact is not offered for change while its code cannot be sent',
    (tester) async {
      usePhoneScreen(tester);
      storage.values['naseh.pin'] = 'plain:482913';
      when(() => auth.restore()).thenAnswer((_) async => true);
      when(() => auth.me()).thenAnswer((_) async => testMe());
      when(() => auth.signInMethods()).thenAnswer(
        (_) async => const SignInMethods(
          email: false,
          google: false,
          phonePasswordOnly: true,
        ),
      );
      await tester.pumpWidget(app());
      await tester.pumpAndSettle();
      await typePin(tester, '482913');
      final container = ProviderScope.containerOf(
        tester.element(find.byType(NasehApp)),
      );
      unawaited(container.read(routerProvider).push('/settings/identities'));
      await tester.pumpAndSettle();
      expect(find.text('رقم الموبايل'), findsOneWidget);
      for (final label in [
        'اربط بريد إلكتروني',
        'غيّر رقم الموبايل',
        'اربط حساب Google',
      ]) {
        expect(find.text(label), findsNothing);
      }
    },
  );

  testWidgets('password sign-in retries with a requested authenticator code', (
    tester,
  ) async {
    usePhoneScreen(tester);
    storage.values['naseh.onboardingSeen'] = '1';
    when(
      () => auth.passwordLogin('user@example.com', 'password1234'),
    ).thenThrow(const ApiException(401, 'TOTP_REQUIRED'));
    when(
      () => auth.passwordLogin(
        'user@example.com',
        'password1234',
        totp: '123456',
      ),
    ).thenAnswer((_) async {});
    when(() => auth.me()).thenAnswer((_) async => testMe());
    await tester.pumpWidget(app());
    await tester.pumpAndSettle();
    await tester.tap(find.text('عندك كلمة مرور؟ ادخل بيها'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).at(0), 'user@example.com');
    await tester.enterText(find.byType(TextField).at(1), 'password1234');
    await tester.pumpAndSettle();
    await tester.tap(find.text('ادخل'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 350));
    expect(find.text('رمز المصادقة'), findsOneWidget);
    await tester.enterText(find.byType(TextField).last, '123456');
    await tester.pump();
    await tester.tap(find.text('تأكيد'));
    await tester.pumpAndSettle();
    verify(
      () => auth.passwordLogin(
        'user@example.com',
        'password1234',
        totp: '123456',
      ),
    ).called(1);
    expect(find.text('اعمل رمز سري'), findsOneWidget);
  });

  testWidgets(
    'changing PIN verifies the current one and writes the confirmed replacement',
    (tester) async {
      usePhoneScreen(tester);
      storage.values['naseh.pin'] = 'plain:482913';
      when(() => auth.restore()).thenAnswer((_) async => true);
      when(() => auth.me()).thenAnswer((_) async => testMe());
      await tester.pumpWidget(app());
      await tester.pumpAndSettle();
      await typePin(tester, '482913');
      final context = tester.element(find.byType(NasehApp));
      final container = ProviderScope.containerOf(context);
      unawaited(container.read(routerProvider).push('/settings/pin'));
      await tester.pumpAndSettle();
      expect(find.text('اكتب رمزك الحالي'), findsOneWidget);
      await typePin(tester, '111111');
      expect(storage.values['naseh.pin'], 'plain:482913');
      await typePin(tester, '482913');
      expect(find.text('اختار رمز سري جديد'), findsOneWidget);
      await typePin(tester, '987654');
      await typePin(tester, '987654');
      expect(storage.values['naseh.pin'], 'plain:987654');
    },
  );

  testWidgets(
    'a returning user is asked for the PIN and a wrong one is counted',
    (tester) async {
      storage.values['naseh.pin'] = 'plain:482913';
      when(() => auth.restore()).thenAnswer((_) async => true);
      when(() => auth.me()).thenAnswer((_) async => testMe());

      await tester.pumpWidget(app());
      await tester.pumpAndSettle();
      expect(find.text('أهلاً يا منى'), findsOneWidget);

      await typePin(tester, '111111');
      expect(find.text('الرقم غلط. فاضلك 4 محاولات.'), findsOneWidget);

      await typePin(tester, '482913');
      expect(find.text('ابدأ التجربة المجانية'), findsOneWidget);
    },
  );
}
