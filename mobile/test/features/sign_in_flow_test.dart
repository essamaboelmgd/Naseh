import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:naseh/app.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/core/storage/secure_store.dart';
import 'package:naseh/features/auth/data/auth_models.dart';
import 'package:naseh/features/auth/data/auth_repository.dart';
import 'package:naseh/features/lock/data/biometrics.dart';
import 'package:naseh/features/lock/data/pin_hasher.dart';
import 'package:naseh/features/lock/data/pin_store.dart';

import '../helpers.dart';

class MockAuthRepository extends Mock implements AuthRepository {}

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

  Widget app() => ProviderScope(
    overrides: [
      authRepositoryProvider.overrideWithValue(auth),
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

    await tester.tap(find.text('كمّل برقم الموبايل'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('phone-field')), '01012345678');
    await tester.pump();
    await tester.tap(find.text('ابعتلي الكود'));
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
    await tester.tap(find.text('كمّل برقم الموبايل'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('phone-field')), '01012345678');
    await tester.pump();
    await tester.tap(find.text('ابعتلي الكود'));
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
