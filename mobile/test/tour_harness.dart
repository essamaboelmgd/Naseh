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
import 'package:naseh/features/finance/data/plan_models.dart';
import 'package:naseh/features/plan/presentation/health_card.dart';
import 'package:naseh/features/plan/presentation/plan_intro.dart';
import 'package:naseh/features/sections/presentation/sections_screen.dart';
import 'package:naseh/features/settings/presentation/settings_screen.dart';

import 'helpers.dart';

class _Session extends SessionController {
  @override
  Future<Session> build() async => SignedIn(testMe());
}

StatefulShellBranch _page(String path, List<GlobalKey> anchors) =>
    StatefulShellBranch(
      routes: [
        GoRoute(
          path: path,
          builder: (_, _) => Scaffold(
            body: Column(
              children: [
                const SizedBox(height: 60),
                Text(path),
                for (final key in anchors)
                  Container(
                    key: key,
                    height: 56,
                    margin: const EdgeInsets.only(top: 16),
                    color: NasehColors.brand400,
                  ),
              ],
            ),
          ),
        ),
      ],
    );

/// The home shell over plain pages and the real sections hub, with the anchors the real Home
/// screen attaches, plus a settings route that can replay the tour.
Future<MemorySecureStore> pumpTourShell(
  WidgetTester tester, {
  bool seen = false,
  bool oldSeenOnly = false,
  bool dark = false,
  bool reduceMotion = false,
  String initialLocation = '/',
}) async {
  usePhoneScreen(tester);
  final store = MemorySecureStore();
  if (seen) store.values[appTourSeenKey] = '1';
  if (oldSeenOnly) store.values['naseh.appTourSeen.v2'] = '1';
  final router = GoRouter(
    initialLocation: initialLocation,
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
                        key: AppTourAnchors.heroAmount,
                        height: 140,
                        color: NasehColors.brand500,
                      ),
                      Container(
                        key: AppTourAnchors.heroTabs,
                        height: 44,
                        margin: const EdgeInsets.only(top: 12),
                        color: NasehColors.brand600,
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
          _page('/transactions', [
            AppTourAnchors.txSearch,
            AppTourAnchors.txFilter,
          ]),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/planning',
                builder: (_, _) => const SectionsScreen(),
                routes: [
                  GoRoute(
                    path: 'plan',
                    builder: (_, _) => Scaffold(
                      body: Column(
                        children: [
                          const SizedBox(height: 60),
                          const Text('/planning/plan'),
                          HealthCard(
                            key: PlanTourAnchors.health,
                            health: const HealthScore(
                              score: null,
                              label: null,
                              labelText: null,
                              delta: null,
                              components: [],
                              nextStep: null,
                            ),
                          ),
                          Container(
                            key: PlanTourAnchors.allocation,
                            height: 56,
                            margin: const EdgeInsets.only(top: 16),
                            color: NasehColors.brand400,
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
          _page('/assistant', [AppTourAnchors.assistantInput]),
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

/// Lets a tour step find its target: the first look, the retries for a target
/// that is not there, and the route or card animations.
Future<void> settleTour(WidgetTester tester) async {
  await tester.pump();
  await tester.pump(const Duration(seconds: 2));
  await tester.pumpAndSettle();
}

/// Taps «التالي» [times] times, waiting for each step to settle.
Future<void> tourForward(WidgetTester tester, [int times = 1]) async {
  for (var i = 0; i < times; i++) {
    await tester.tap(find.text('التالي'));
    await settleTour(tester);
  }
}
