import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/storage/secure_store.dart';
import 'package:naseh/core/theme/app_theme.dart';
import 'package:naseh/core/theme/tokens.g.dart';
import 'package:naseh/core/tour/app_tour.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/home/presentation/home_shell.dart';
import 'package:naseh/features/lock/data/biometrics.dart';
import 'package:naseh/features/settings/presentation/settings_screen.dart';

import 'helpers.dart';

class _Session extends SessionController {
  @override
  Future<Session> build() async => SignedIn(testMe());
}

/// The home shell over plain pages, with the tour anchors the real Home
/// screen attaches, plus a settings route that can replay the tour.
Future<MemorySecureStore> pumpTourShell(
  WidgetTester tester, {
  bool seen = false,
  bool dark = false,
  bool reduceMotion = false,
}) async {
  usePhoneScreen(tester);
  final store = MemorySecureStore();
  if (seen) store.values['naseh.appTourSeen'] = '1';
  final router = GoRouter(
    routes: [
      StatefulShellRoute.indexedStack(
        builder: (_, _, shell) => HomeShell(shell: shell),
        branches: [
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/',
                builder: (context, _) => Scaffold(
                  body: Column(
                    children: [
                      const SizedBox(height: 60),
                      Container(
                        key: AppTourAnchors.hero,
                        height: 180,
                        color: NasehColors.brand500,
                      ),
                      Container(
                        key: AppTourAnchors.accounts,
                        height: 120,
                        margin: const EdgeInsets.only(top: 24),
                        color: NasehColors.brand400,
                      ),
                      TextButton(
                        onPressed: () => context.push('/settings'),
                        child: const Text('open-settings'),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
          for (final path in ['/transactions', '/planning', '/assistant'])
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: path,
                  builder: (_, _) => Scaffold(body: Text(path)),
                ),
              ],
            ),
        ],
      ),
      GoRoute(path: '/settings', builder: (_, _) => const SettingsScreen()),
    ],
  );
  addTearDown(router.dispose);
  await tester.pumpWidget(
    ProviderScope(
      overrides: <Override>[
        secureStoreProvider.overrideWithValue(store),
        sessionProvider.overrideWith(_Session.new),
        meProvider.overrideWithValue(testMe()),
        biometricsProvider.overrideWithValue(FakeBiometrics()),
      ],
      child: MediaQuery(
        data: MediaQueryData(
          size: const Size(390, 844),
          disableAnimations: reduceMotion,
        ),
        child: MaterialApp.router(
          debugShowCheckedModeBanner: false,
          theme: dark ? AppTheme.dark() : AppTheme.light(),
          locale: const Locale('ar', 'EG'),
          supportedLocales: const [Locale('ar', 'EG')],
          localizationsDelegates: GlobalMaterialLocalizations.delegates,
          routerConfig: router,
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
  return store;
}
