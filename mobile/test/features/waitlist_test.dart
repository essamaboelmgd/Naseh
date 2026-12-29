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
import 'package:naseh/features/auth/presentation/welcome_screen.dart';
import 'package:naseh/features/waitlist/application/launch_provider.dart';
import 'package:naseh/features/waitlist/data/waitlist_repository.dart';
import 'package:naseh/features/waitlist/presentation/waitlist_screen.dart';

import '../helpers.dart';
import 'sign_in_flow_test.dart' show MockAuthRepository;

class MockWaitlistRepository extends Mock implements WaitlistRepository {}

void main() {
  late MockAuthRepository auth;
  late MockWaitlistRepository waitlist;

  setUp(() {
    auth = MockAuthRepository();
    waitlist = MockWaitlistRepository();
    when(() => auth.sessionExpired).thenAnswer((_) => const Stream.empty());
    when(() => auth.restore()).thenAnswer((_) async => false);
  });

  Future<void> showLogin(
    WidgetTester tester, {
    required bool waitlistMode,
    List<String>? visitedWaitlist,
    SignInMethods methods = SignInMethods.all,
  }) async {
    usePhoneScreen(tester);
    final router = GoRouter(
      routes: [
        GoRoute(path: '/', builder: (_, _) => const LoginScreen()),
        GoRoute(
          path: '/waitlist',
          builder: (_, state) {
            visitedWaitlist?.add(state.extra! as String);
            return WaitlistScreen(initialPhone: state.extra as String?);
          },
        ),
      ],
    );
    addTearDown(router.dispose);
    await tester.pumpWidget(
      ProviderScope(
        overrides: <Override>[
          authRepositoryProvider.overrideWithValue(auth),
          waitlistRepositoryProvider.overrideWithValue(waitlist),
          signInMethodsProvider.overrideWith((_) async => methods),
          waitlistModeProvider.overrideWith((_) async => waitlistMode),
        ],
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

  Future<void> showScreen(WidgetTester tester, {String? phone}) async {
    usePhoneScreen(tester);
    await tester.pumpWidget(
      testApp(
        WaitlistScreen(initialPhone: phone),
        overrides: [waitlistRepositoryProvider.overrideWithValue(waitlist)],
      ),
    );
    await tester.pumpAndSettle();
  }

  Future<void> fillDetails(WidgetTester tester) async {
    await tester.enterText(find.byKey(const Key('waitlist-name')), ' منى ');
    await tester.enterText(
      find.byKey(const Key('waitlist-email')),
      'mona@example.com',
    );
    await tester.pump();
    await tester.ensureVisible(find.byKey(const Key('waitlist-governorate')));
    await tester.tap(find.byKey(const Key('waitlist-governorate')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('الجيزة').last);
    await tester.pumpAndSettle();
  }

  const joinButton = 'انضم لقايمة الانتظار';
  bool enabled(WidgetTester tester) =>
      tester
          .widget<FilledButton>(
            find.ancestor(
              of: find.text(joinButton).last,
              matching: find.byType(FilledButton),
            ),
          )
          .onPressed !=
      null;

  group('waitlist screen', () {
    testWidgets('needs every detail, and prefills the number', (tester) async {
      await showScreen(tester, phone: '01012345678');
      expect(find.text('01012345678'), findsOneWidget);
      expect(enabled(tester), isFalse);
      await fillDetails(tester);
      expect(enabled(tester), isTrue);
      await tester.enterText(
        find.byKey(const Key('phone-field')),
        '01312345678',
      );
      await tester.pump();
      expect(enabled(tester), isFalse);
    });

    testWidgets('a malformed or missing email blocks sending', (tester) async {
      await showScreen(tester, phone: '01012345678');
      await fillDetails(tester);
      await tester.enterText(find.byKey(const Key('waitlist-email')), 'nope');
      await tester.pump();
      expect(find.text('اكتب إيميل صحيح، زي name@gmail.com.'), findsOneWidget);
      expect(enabled(tester), isFalse);
      await tester.enterText(find.byKey(const Key('waitlist-email')), '');
      await tester.pump();
      expect(enabled(tester), isFalse);
    });

    testWidgets('someone who joined before is told so', (tester) async {
      when(
        () => waitlist.join(
          name: any(named: 'name'),
          phone: any(named: 'phone'),
          email: any(named: 'email'),
          governorate: any(named: 'governorate'),
        ),
      ).thenAnswer(
        (_) async => const WaitlistPlace(position: 501, alreadyJoined: true),
      );
      await showScreen(tester, phone: '01012345678');
      await fillDetails(tester);
      await tester.tap(find.text(joinButton).last);
      await tester.pumpAndSettle();
      expect(find.text('إنت مسجل قبل كده'), findsOneWidget);
      expect(find.textContaining('بريميوم'), findsNothing);
    });

    testWidgets('joining shows the position and what happens next', (
      tester,
    ) async {
      when(
        () => waitlist.join(
          name: any(named: 'name'),
          phone: any(named: 'phone'),
          email: any(named: 'email'),
          governorate: any(named: 'governorate'),
        ),
      ).thenAnswer(
        (_) async => const WaitlistPlace(position: 42, founder: true),
      );
      await showScreen(tester, phone: '01012345678');
      await fillDetails(tester);
      await tester.tap(find.text(joinButton).last);
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('waitlist-position')), findsOneWidget);
      expect(find.text('42'), findsOneWidget);
      expect(find.text('إنت عضو مؤسس'), findsOneWidget);
      expect(find.textContaining('3 شهور بريميوم'), findsOneWidget);
      expect(find.text('هنبعتلك أول ما نفتح.'), findsOneWidget);
      verify(
        () => waitlist.join(
          name: 'منى',
          phone: '01012345678',
          email: 'mona@example.com',
          governorate: 'giza',
        ),
      ).called(1);
    });

    testWidgets('a server rejection stays on the form with its message', (
      tester,
    ) async {
      when(
        () => waitlist.join(
          name: any(named: 'name'),
          phone: any(named: 'phone'),
          email: any(named: 'email'),
          governorate: any(named: 'governorate'),
        ),
      ).thenThrow(
        const ApiException(400, 'VALIDATION_FAILED', {'field': 'phone'}),
      );
      await showScreen(tester, phone: '01012345678');
      await fillDetails(tester);
      await tester.tap(find.text(joinButton).last);
      await tester.pumpAndSettle();
      expect(find.textContaining('اكتب رقم موبايل مصري صحيح'), findsOneWidget);
      expect(find.byKey(const Key('waitlist-position')), findsNothing);
    });
  });

  group('sign-in in waitlist mode', () {
    testWidgets('offers the waitlist and carries the typed number', (
      tester,
    ) async {
      final visited = <String>[];
      await showLogin(tester, waitlistMode: true, visitedWaitlist: visited);
      await tester.enterText(
        find.byKey(const Key('phone-field')),
        '01012345678',
      );
      await tester.pump();
      await tester.tap(find.text(joinButton));
      await tester.pumpAndSettle();
      expect(visited, ['01012345678']);
      expect(find.byKey(const Key('waitlist-name')), findsOneWidget);
    });

    testWidgets('a number the server refuses opens the waitlist screen', (
      tester,
    ) async {
      when(
        () => auth.requestCode('01012345678'),
      ).thenThrow(const ApiException(403, 'WAITLIST_ONLY'));
      final visited = <String>[];
      await showLogin(tester, waitlistMode: true, visitedWaitlist: visited);
      await tester.enterText(
        find.byKey(const Key('phone-field')),
        '01012345678',
      );
      await tester.pump();
      await tester.tap(find.text('ابعتلي كود'));
      await tester.pumpAndSettle();
      expect(visited, ['01012345678']);
      expect(find.byKey(const Key('waitlist-name')), findsOneWidget);
      expect(find.text('01012345678'), findsOneWidget);
    });

    testWidgets('an existing number still gets its code', (tester) async {
      const sent = CodeSent(phone: '+201012345678', resendInSeconds: 60);
      when(() => auth.requestCode('01012345678')).thenAnswer((_) async => sent);
      await showLogin(tester, waitlistMode: true);
      await tester.enterText(
        find.byKey(const Key('phone-field')),
        '01012345678',
      );
      await tester.pump();
      await tester.tap(find.text('ابعتلي كود'));
      await tester.pumpAndSettle();
      verify(() => auth.requestCode('01012345678')).called(1);
      expect(find.byKey(const Key('waitlist-name')), findsNothing);
    });

    testWidgets('password sign-in stays open without a new account option', (
      tester,
    ) async {
      final visited = <String>[];
      await showLogin(
        tester,
        waitlistMode: true,
        visitedWaitlist: visited,
        methods: const SignInMethods(phone: false, phonePasswordOnly: true),
      );
      expect(find.text('ادخل'), findsOneWidget);
      expect(find.text('حساب جديد'), findsNothing);
      await tester.tap(find.text(joinButton));
      await tester.pumpAndSettle();
      expect(visited, ['']);
    });

    testWidgets('shows no waitlist button when the mode is off', (
      tester,
    ) async {
      await showLogin(tester, waitlistMode: false);
      expect(find.text(joinButton), findsNothing);
      expect(find.text('لو أول مرة، هنعملّك حساب تلقائي.'), findsOneWidget);
    });
  });

  group('launch status', () {
    test('a failed check means the app stays open', () async {
      when(
        () => waitlist.isWaitlistMode(),
      ).thenThrow(const ApiException.network());
      final container = ProviderContainer(
        overrides: [waitlistRepositoryProvider.overrideWithValue(waitlist)],
      );
      addTearDown(container.dispose);
      expect(await container.read(waitlistModeProvider.future), isFalse);
    });

    test('the server flag is passed through', () async {
      when(() => waitlist.isWaitlistMode()).thenAnswer((_) async => true);
      final container = ProviderContainer(
        overrides: [waitlistRepositoryProvider.overrideWithValue(waitlist)],
      );
      addTearDown(container.dispose);
      expect(await container.read(waitlistModeProvider.future), isTrue);
    });
  });

  test('WAITLIST_ONLY has a readable Arabic message', () {
    expect(
      const ApiException(403, 'WAITLIST_ONLY').message,
      contains('قايمة الانتظار'),
    );
  });
}
