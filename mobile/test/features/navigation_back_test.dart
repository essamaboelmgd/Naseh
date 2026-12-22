import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/theme/app_theme.dart';
import 'package:naseh/core/widgets/naseh_app_bar.dart';
import 'package:naseh/features/home/presentation/home_shell.dart';
import 'package:naseh/features/wealth/presentation/form_sheet.dart';

import '../helpers.dart';

Widget _page(String name, {List<Widget> children = const []}) => Scaffold(
  body: Center(
    child: Column(
      mainAxisSize: MainAxisSize.min,
      children: [Text(name), ...children],
    ),
  ),
);

class _Harness {
  _Harness(this.exits);

  final List<int> exits;
  late final GoRouter router = GoRouter(
    routes: [
      StatefulShellRoute.indexedStack(
        builder: (_, _, shell) =>
            HomeShell(shell: shell, onExit: () => exits.add(1)),
        branches: [
          StatefulShellBranch(
            routes: [GoRoute(path: '/', builder: (_, _) => _page('home-page'))],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/planning',
                builder: (context, _) => _page(
                  'plan-page',
                  children: [
                    TextButton(
                      onPressed: () => context.push('/tasks'),
                      child: const Text('open-tasks'),
                    ),
                    TextButton(
                      onPressed: () => context.push('/planning/budgets'),
                      child: const Text('open-budgets'),
                    ),
                    TextButton(
                      onPressed: () => showFormSheet<void>(
                        context,
                        (_) =>
                            const SizedBox(height: 300, child: Text('sheet')),
                      ),
                      child: const Text('open-sheet'),
                    ),
                  ],
                ),
                routes: [
                  GoRoute(
                    path: 'budgets',
                    builder: (_, _) => _page('budgets-page'),
                  ),
                ],
              ),
            ],
          ),
        ],
      ),
      GoRoute(path: '/tasks', builder: (_, _) => _page('tasks-page')),
    ],
  );
}

Future<_Harness> _pump(WidgetTester tester, {String at = '/'}) async {
  usePhoneScreen(tester);
  final harness = _Harness([]);
  harness.router.go(at);
  await tester.pumpWidget(
    ProviderScope(
      child: MaterialApp.router(
        debugShowCheckedModeBanner: false,
        theme: AppTheme.light(),
        locale: const Locale('ar', 'EG'),
        supportedLocales: const [Locale('ar', 'EG')],
        localizationsDelegates: GlobalMaterialLocalizations.delegates,
        routerConfig: harness.router,
      ),
    ),
  );
  await tester.pumpAndSettle();
  return harness;
}

Future<void> _back(WidgetTester tester) async {
  await tester.binding.handlePopRoute();
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('back from a page pushed over a tab returns to that tab', (
    tester,
  ) async {
    await _pump(tester, at: '/planning');
    await tester.tap(find.text('open-tasks'));
    await tester.pumpAndSettle();
    expect(find.text('tasks-page'), findsOneWidget);

    await _back(tester);

    expect(find.text('plan-page'), findsOneWidget);
  });

  testWidgets('back inside a tab pops its sub page before leaving the tab', (
    tester,
  ) async {
    final harness = await _pump(tester, at: '/planning');
    await tester.tap(find.text('open-budgets'));
    await tester.pumpAndSettle();
    expect(find.text('budgets-page'), findsOneWidget);

    await _back(tester);
    expect(find.text('plan-page'), findsOneWidget);

    await _back(tester);
    expect(find.text('home-page'), findsOneWidget);
    expect(harness.exits, isEmpty);
  });

  testWidgets('back on Home asks twice before exiting', (tester) async {
    final harness = await _pump(tester);

    await _back(tester);
    expect(find.text('اضغط تاني للخروج'), findsOneWidget);
    expect(harness.exits, isEmpty);

    await _back(tester);
    expect(harness.exits, hasLength(1));
  });

  testWidgets('a bottom sheet opens above the navigation bar', (tester) async {
    await _pump(tester, at: '/planning');
    expect(find.byType(NasehBottomNav).hitTestable(), findsOneWidget);

    await tester.tap(find.text('open-sheet'));
    await tester.pumpAndSettle();

    expect(find.text('sheet'), findsOneWidget);
    expect(find.byType(NasehBottomNav).hitTestable(), findsNothing);
    final sheet = tester.getRect(find.text('sheet'));
    final nav = tester.getRect(find.byType(NasehBottomNav));
    expect(sheet.bottom, greaterThan(nav.top));
  });

  testWidgets(
    'the app bar title stays centred beside a back button and an action',
    (tester) async {
      usePhoneScreen(tester);
      await tester.pumpWidget(
        testApp(
          const Scaffold(
            appBar: NasehAppBar(
              title: 'التزام جديد',
              showBack: true,
              balanced: false,
              action: SizedBox(width: 80, height: 40),
            ),
          ),
        ),
      );

      expect(tester.getCenter(find.text('التزام جديد')).dx, closeTo(195, 0.5));
    },
  );
}
