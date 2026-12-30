import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mocktail/mocktail.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/core/theme/app_theme.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/auth/application/sign_in_methods.dart';
import 'package:naseh/features/auth/data/auth_models.dart';
import 'package:naseh/features/auth/data/auth_repository.dart';
import 'package:naseh/features/auth/presentation/setup_screen.dart';
import 'package:naseh/features/auth/presentation/welcome_screen.dart';

import '../helpers.dart';
import 'sign_in_flow_test.dart' show MockAuthRepository;

const _passwordOnly = SignInMethods(phone: false, phonePasswordOnly: true);
const _phone = '01012345678';
const _password = 'a long test password';

void main() {
  late MockAuthRepository auth;

  setUp(() {
    auth = MockAuthRepository();
    when(() => auth.sessionExpired).thenAnswer((_) => const Stream.empty());
    when(() => auth.restore()).thenAnswer((_) async => false);
    when(() => auth.me()).thenAnswer((_) async => testMe(onboarded: false));
  });

  Future<void> pumpApp(
    WidgetTester tester,
    Widget home, {
    SignInMethods? methods,
  }) async {
    tester.view
      ..physicalSize = const Size(780, 1688)
      ..devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    final router = GoRouter(
      routes: [GoRoute(path: '/', builder: (_, _) => home)],
    );
    addTearDown(router.dispose);
    final overrides = <Override>[
      authRepositoryProvider.overrideWithValue(auth),
      signInMethodsProvider.overrideWith(
        (_) async => methods ?? SignInMethods.all,
      ),
    ];
    await tester.pumpWidget(
      ProviderScope(
        overrides: overrides,
        child: MaterialApp.router(
          routerConfig: router,
          theme: AppTheme.light(),
          locale: const Locale('ar', 'EG'),
          supportedLocales: const [Locale('ar', 'EG')],
          localizationsDelegates: GlobalMaterialLocalizations.delegates,
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

  Future<void> fill(WidgetTester tester, String password) async {
    await tester.enterText(find.byKey(const Key('identifier-field')), _phone);
    await tester.enterText(find.byKey(const Key('password-field')), password);
    await tester.pump();
  }

  bool enabled(WidgetTester tester, String label) =>
      tester
          .widget<FilledButton>(
            find.ancestor(
              of: find.text(label),
              matching: find.byType(FilledButton),
            ),
          )
          .onPressed !=
      null;

  group('phone and password while SMS codes are off', () {
    testWidgets('shows the password form instead of the code request', (
      tester,
    ) async {
      await pumpApp(tester, const LoginScreen(), methods: _passwordOnly);
      expect(find.byKey(const Key('password-field')), findsOneWidget);
      expect(find.text('ابعتلي كود'), findsNothing);
      expect(find.text('عندي كود دخول'), findsNothing);
      expect(find.text('عندك كلمة مرور؟ ادخل بيها'), findsNothing);
    });

    testWidgets('signs in with an email as well', (tester) async {
      when(
        () => auth.passwordLogin('mona@example.com', _password),
      ).thenAnswer((_) async {});
      await pumpApp(tester, const LoginScreen(), methods: _passwordOnly);
      await tester.enterText(
        find.byKey(const Key('identifier-field')),
        'mona@example.com',
      );
      await tester.enterText(
        find.byKey(const Key('password-field')),
        _password,
      );
      await tester.pump();
      await tester.tap(find.text('ادخل'));
      await tester.pumpAndSettle();
      verify(() => auth.passwordLogin('mona@example.com', _password)).called(1);
    });

    testWidgets('signs in with the number and password', (tester) async {
      when(
        () => auth.passwordLogin(_phone, _password),
      ).thenAnswer((_) async {});
      await pumpApp(tester, const LoginScreen(), methods: _passwordOnly);
      await fill(tester, _password);
      await tester.tap(find.text('ادخل'));
      await tester.pumpAndSettle();
      verify(() => auth.passwordLogin(_phone, _password)).called(1);
    });

    testWidgets(
      'creates an account only with a number, email and long password',
      (tester) async {
        when(
          () => auth.registerWithPassword(
            phone: _phone,
            email: 'mona@example.com',
            password: _password,
          ),
        ).thenAnswer((_) async {});
        await pumpApp(tester, const LoginScreen(), methods: _passwordOnly);
        await tester.tap(find.text('حساب جديد'));
        await tester.pump();
        Future<void> type(String field, String text) async {
          await tester.enterText(find.byKey(Key(field)), text);
          await tester.pump();
        }

        await type('phone-field', _phone);
        await type('password-field', _password);
        expect(enabled(tester, 'اعمل الحساب'), isFalse);
        await type('email-field', 'mona@example.com');
        await type('password-field', 'short');
        expect(enabled(tester, 'اعمل الحساب'), isFalse);
        await type('password-field', _password);
        expect(enabled(tester, 'اعمل الحساب'), isTrue);
        await tester.tap(find.text('اعمل الحساب'));
        await tester.pumpAndSettle();
        verify(
          () => auth.registerWithPassword(
            phone: _phone,
            email: 'mona@example.com',
            password: _password,
          ),
        ).called(1);
      },
    );

    testWidgets('a lock-out shows how many minutes to wait', (tester) async {
      when(() => auth.passwordLogin(any(), any())).thenThrow(
        const ApiException(429, 'SIGN_IN_LOCKED', {'retryAfterSeconds': 900}),
      );
      await pumpApp(tester, const LoginScreen(), methods: _passwordOnly);
      await fill(tester, 'wrong password');
      await tester.tap(find.text('ادخل'));
      await tester.pumpAndSettle();
      expect(
        find.text('جرّبت كتير. استنى 15 دقيقة وجرّب تاني.'),
        findsOneWidget,
      );
    });

    testWidgets('a demo code stays reachable when the server allows it', (
      tester,
    ) async {
      await pumpApp(
        tester,
        const LoginScreen(),
        methods: const SignInMethods(phonePasswordOnly: true),
      );
      expect(find.byKey(const Key('password-field')), findsOneWidget);
      await tester.tap(find.text('عندي كود دخول'));
      await tester.pumpAndSettle();
      expect(find.text('ابعتلي كود'), findsOneWidget);
      expect(find.byKey(const Key('password-field')), findsNothing);
    });
  });

  group('the optional password after a code sign-up', () {
    ProviderContainer container() {
      final container = ProviderContainer(
        overrides: [authRepositoryProvider.overrideWithValue(auth)],
      );
      addTearDown(container.dispose);
      return container;
    }

    test(
      'a code sign-in offers a password and a password sign-in does not',
      () async {
        when(() => auth.verifyCode(any(), any())).thenAnswer((_) async {});
        when(() => auth.passwordLogin(any(), any())).thenAnswer((_) async {});
        final c = container();
        await c.read(sessionProvider.future);
        expect(c.read(passwordOfferProvider), isFalse);
        await c.read(sessionProvider.notifier).passwordLogin(_phone, _password);
        expect(c.read(passwordOfferProvider), isFalse);
        await c
            .read(sessionProvider.notifier)
            .verifyCode('+20$_phone', '123456');
        expect(c.read(passwordOfferProvider), isTrue);
      },
    );
  });

  testWidgets('the password step saves the password and moves on', (
    tester,
  ) async {
    when(() => auth.setPassword(_password)).thenAnswer((_) async {});
    when(() => auth.verifyCode(any(), any())).thenAnswer((_) async {});
    tester.view
      ..physicalSize = const Size(780, 1688)
      ..devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    final container = ProviderContainer(
      overrides: [authRepositoryProvider.overrideWithValue(auth)],
    );
    addTearDown(container.dispose);
    await container.read(sessionProvider.future);
    await container
        .read(sessionProvider.notifier)
        .verifyCode('+20$_phone', '123456');
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: MaterialApp(
          theme: AppTheme.light(),
          locale: const Locale('ar', 'EG'),
          supportedLocales: const [Locale('ar', 'EG')],
          localizationsDelegates: GlobalMaterialLocalizations.delegates,
          home: const SetupScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('اعمل كلمة مرور'), findsWidgets);
    await tester.enterText(
      find.byKey(const Key('new-password-field')),
      _password,
    );
    await tester.pump();
    await tester.tap(find.text('احفظ كلمة المرور'));
    await tester.pumpAndSettle();
    verify(() => auth.setPassword(_password)).called(1);
    expect(container.read(passwordOfferProvider), isFalse);
    expect(find.byKey(const Key('name-field')), findsOneWidget);
  });

  testWidgets('skipping the password step goes straight to setup', (
    tester,
  ) async {
    when(() => auth.verifyCode(any(), any())).thenAnswer((_) async {});
    tester.view
      ..physicalSize = const Size(780, 1688)
      ..devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    final container = ProviderContainer(
      overrides: [authRepositoryProvider.overrideWithValue(auth)],
    );
    addTearDown(container.dispose);
    await container.read(sessionProvider.future);
    await container
        .read(sessionProvider.notifier)
        .verifyCode('+20$_phone', '123456');
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: MaterialApp(
          theme: AppTheme.light(),
          locale: const Locale('ar', 'EG'),
          supportedLocales: const [Locale('ar', 'EG')],
          localizationsDelegates: GlobalMaterialLocalizations.delegates,
          home: const SetupScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('بعدين'));
    await tester.pumpAndSettle();
    verifyNever(() => auth.setPassword(any()));
    expect(find.byKey(const Key('name-field')), findsOneWidget);
  });
}
