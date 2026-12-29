import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mocktail/mocktail.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/core/theme/app_theme.dart';
import 'package:naseh/features/auth/application/sign_in_methods.dart';
import 'package:naseh/features/auth/data/auth_models.dart';
import 'package:naseh/features/auth/data/auth_repository.dart';
import 'package:naseh/features/auth/data/google_identity.dart';
import 'package:naseh/features/auth/presentation/welcome_screen.dart';

import '../helpers.dart';
import 'sign_in_flow_test.dart' show FakeGoogleIdentity, MockAuthRepository;

void main() {
  late MockAuthRepository auth;
  late List<Object?> pushed;

  setUp(() {
    auth = MockAuthRepository();
    pushed = [];
    when(() => auth.sessionExpired).thenAnswer((_) => const Stream.empty());
    when(() => auth.restore()).thenAnswer((_) async => false);
  });

  Future<void> show(
    WidgetTester tester, {
    Future<SignInMethods> Function()? methods,
    GoogleIdentityClient? google,
    Brightness brightness = Brightness.light,
    double textScale = 1,
    Size size = const Size(390, 844),
  }) async {
    tester.view
      ..physicalSize = size * 2
      ..devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    final router = GoRouter(
      routes: [
        GoRoute(path: '/', builder: (_, _) => const LoginScreen()),
        for (final path in ['/code', '/email', '/password'])
          GoRoute(
            path: path,
            builder: (_, state) {
              pushed.add(state.extra ?? path);
              return Scaffold(body: Text('page $path'));
            },
          ),
      ],
    );
    addTearDown(router.dispose);
    final overrides = <Override>[
      authRepositoryProvider.overrideWithValue(auth),
      if (methods != null)
        signInMethodsProvider.overrideWith((_) => methods())
      else
        signInMethodsProvider.overrideWith((_) async => SignInMethods.all),
      if (google != null) googleIdentityProvider.overrideWithValue(google),
    ];
    await tester.pumpWidget(
      ProviderScope(
        overrides: overrides,
        child: MaterialApp.router(
          routerConfig: router,
          theme: brightness == Brightness.dark
              ? AppTheme.dark()
              : AppTheme.light(),
          locale: const Locale('ar', 'EG'),
          supportedLocales: const [Locale('ar', 'EG')],
          localizationsDelegates: GlobalMaterialLocalizations.delegates,
          builder: (context, child) => MediaQuery(
            data: MediaQuery.of(
              context,
            ).copyWith(textScaler: TextScaler.linear(textScale)),
            child: child!,
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

  final sendButton = find.ancestor(
    of: find.text('ابعتلي كود'),
    matching: find.byType(FilledButton),
  );

  bool enabled(WidgetTester tester, Finder button) =>
      tester.widget<FilledButton>(button).onPressed != null;

  group('phone', () {
    testWidgets('the code button needs a complete number', (tester) async {
      await show(tester);
      expect(enabled(tester, sendButton), isFalse);
      await tester.enterText(find.byKey(const Key('phone-field')), '010123');
      await tester.pump();
      expect(enabled(tester, sendButton), isFalse);
      await tester.enterText(
        find.byKey(const Key('phone-field')),
        '01012345678',
      );
      await tester.pump();
      expect(enabled(tester, sendButton), isTrue);
    });

    testWidgets('requests a code and opens the code page', (tester) async {
      const sent = CodeSent(phone: '+201012345678', resendInSeconds: 60);
      when(() => auth.requestCode('01012345678')).thenAnswer((_) async => sent);
      await show(tester);
      await tester.enterText(
        find.byKey(const Key('phone-field')),
        '01012345678',
      );
      await tester.pump();
      await tester.tap(find.text('ابعتلي كود'));
      await tester.pumpAndSettle();
      expect(pushed.single, same(sent));
    });

    testWidgets('a server rejection shows beside the field', (tester) async {
      when(
        () => auth.requestCode(any()),
      ).thenThrow(const ApiException(400, 'VALIDATION_FAILED'));
      await show(tester);
      await tester.enterText(
        find.byKey(const Key('phone-field')),
        '01012345678',
      );
      await tester.pump();
      await tester.tap(find.text('ابعتلي كود'));
      await tester.pumpAndSettle();
      expect(find.textContaining('اكتب رقم موبايل مصري صحيح'), findsOneWidget);
      expect(pushed, isEmpty);
    });
  });

  group('available methods', () {
    testWidgets('all methods show by default', (tester) async {
      await show(tester);
      expect(find.text('رقم الموبايل'), findsOneWidget);
      expect(find.text('كمّل بـ Google'), findsOneWidget);
      expect(find.text('كمّل بالإيميل'), findsOneWidget);
      expect(find.text('عندك كلمة مرور؟ ادخل بيها'), findsOneWidget);
    });

    testWidgets('Google is hidden when the server turns it off', (
      tester,
    ) async {
      await show(
        tester,
        methods: () async => const SignInMethods(google: false),
      );
      expect(find.text('كمّل بـ Google'), findsNothing);
      expect(find.text('كمّل بالإيميل'), findsOneWidget);
    });

    testWidgets('email and password are hidden when switched off', (
      tester,
    ) async {
      await show(
        tester,
        methods: () async => const SignInMethods(email: false, password: false),
      );
      expect(find.text('كمّل بالإيميل'), findsNothing);
      expect(find.text('عندك كلمة مرور؟ ادخل بيها'), findsNothing);
      expect(find.text('كمّل بـ Google'), findsOneWidget);
    });

    testWidgets('without phone, a notice replaces it and the rest lead', (
      tester,
    ) async {
      await show(
        tester,
        methods: () async => const SignInMethods(phone: false),
      );
      expect(find.text('رقم الموبايل'), findsNothing);
      expect(find.byKey(const Key('phone-field')), findsNothing);
      expect(find.text('أو'), findsNothing);
      expect(find.textContaining('مش متاح دلوقتي'), findsOneWidget);
      expect(find.text('كمّل بـ Google'), findsOneWidget);
    });

    testWidgets('an older server that omits fields keeps them on', (
      tester,
    ) async {
      final methods = SignInMethods.fromJson(const {
        'phone': true,
        'google': true,
      });
      expect(methods.email, isTrue);
      expect(methods.password, isTrue);
      expect(SignInMethods.fromJson(const {}).google, isFalse);
    });

    testWidgets(
      'an error while loading falls back to every method but Google',
      (tester) async {
        await show(
          tester,
          methods: () => Future.error(const ApiException(0, 'NETWORK')),
        );
        expect(find.text('كمّل بـ Google'), findsNothing);
        expect(find.text('كمّل بالإيميل'), findsOneWidget);
        expect(find.byKey(const Key('phone-field')), findsOneWidget);
      },
    );

    testWidgets('the phone section does not wait for the answer', (
      tester,
    ) async {
      final never = Completer<SignInMethods>();
      await show(tester, methods: () => never.future);
      expect(find.byKey(const Key('phone-field')), findsOneWidget);
    });
  });

  group('busy', () {
    testWidgets('every action is disabled while a code is requested', (
      tester,
    ) async {
      final pending = Completer<CodeSent>();
      when(() => auth.requestCode(any())).thenAnswer((_) => pending.future);
      await show(tester);
      await tester.enterText(
        find.byKey(const Key('phone-field')),
        '01012345678',
      );
      await tester.pump();
      await tester.tap(find.text('ابعتلي كود'));
      await tester.pump();
      for (final label in ['كمّل بـ Google', 'كمّل بالإيميل']) {
        final button = find.ancestor(
          of: find.text(label),
          matching: find.byType(FilledButton),
        );
        expect(enabled(tester, button), isFalse, reason: label);
      }
      expect(
        tester
            .widget<TextButton>(
              find.widgetWithText(TextButton, 'عندك كلمة مرور؟ ادخل بيها'),
            )
            .onPressed,
        isNull,
      );
      pending.complete(
        const CodeSent(phone: '+201012345678', resendInSeconds: 60),
      );
      await tester.pumpAndSettle();
    });

    testWidgets('every action is disabled while Google is in flight', (
      tester,
    ) async {
      final google = FakeGoogleIdentity();
      final pending = Completer<bool>();
      when(() => auth.googleEnabled()).thenAnswer((_) => pending.future);
      when(() => auth.googleLogin(any())).thenAnswer((_) async {});
      when(() => auth.me()).thenAnswer((_) async => testMe());
      await show(tester, google: google);
      await tester.tap(find.text('كمّل بـ Google'));
      await tester.pump();
      await tester.enterText(
        find.byKey(const Key('phone-field')),
        '01012345678',
      );
      await tester.pump();
      expect(enabled(tester, sendButton), isFalse);
      expect(
        enabled(
          tester,
          find.ancestor(
            of: find.text('كمّل بالإيميل'),
            matching: find.byType(FilledButton),
          ),
        ),
        isFalse,
      );
      expect(
        tester
            .widget<TextButton>(
              find.widgetWithText(TextButton, 'عندك كلمة مرور؟ ادخل بيها'),
            )
            .onPressed,
        isNull,
      );
      pending.complete(true);
      await tester.pumpAndSettle();
      expect(google.calls, 1);
    });

    testWidgets('Google cancellation sends nothing and frees the screen', (
      tester,
    ) async {
      final google = FakeGoogleIdentity(token: null);
      when(() => auth.googleEnabled()).thenAnswer((_) async => true);
      await show(tester, google: google);
      await tester.tap(find.text('كمّل بـ Google'));
      await tester.pumpAndSettle();
      verifyNever(() => auth.googleLogin(any(), totp: any(named: 'totp')));
      expect(
        tester
            .widget<TextButton>(
              find.widgetWithText(TextButton, 'عندك كلمة مرور؟ ادخل بيها'),
            )
            .onPressed,
        isNotNull,
      );
    });

    testWidgets('a Google error shows the server message', (tester) async {
      final google = FakeGoogleIdentity();
      when(() => auth.googleEnabled()).thenAnswer((_) async => true);
      when(
        () => auth.googleLogin(any()),
      ).thenThrow(const ApiException(401, 'GOOGLE_INVALID'));
      await show(tester, google: google);
      await tester.tap(find.text('كمّل بـ Google'));
      await tester.pumpAndSettle();
      expect(find.byType(SnackBar), findsOneWidget);
    });
  });

  group('fit', () {
    for (final size in const [Size(360, 640), Size(390, 844)]) {
      for (final dark in [false, true]) {
        for (final scale in [1.0, 1.3]) {
          testWidgets('${size.width.toInt()}x${size.height.toInt()} '
              '${dark ? 'dark' : 'light'} x$scale has no overflow', (
            tester,
          ) async {
            await show(
              tester,
              size: size,
              textScale: scale,
              brightness: dark ? Brightness.dark : Brightness.light,
            );
            expect(tester.takeException(), isNull);
          });
        }
      }
    }
  });
}
