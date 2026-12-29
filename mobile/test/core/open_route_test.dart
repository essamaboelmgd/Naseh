import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/routing/open_route.dart';

void main() {
  late GoRouter router;

  Future<void> pump(WidgetTester tester) async {
    router = GoRouter(
      routes: [
        for (final path in ['/', '/transactions', '/goals/:id'])
          GoRoute(path: path, builder: (_, state) => Text(state.uri.path)),
      ],
    );
    addTearDown(router.dispose);
    await tester.pumpWidget(MaterialApp.router(routerConfig: router));
  }

  testWidgets('a page without the bottom bar can go back to home', (
    tester,
  ) async {
    await pump(tester);
    openRoute(router, '/goals/g-1');
    await tester.pumpAndSettle();
    expect(find.text('/goals/g-1'), findsOneWidget);
    expect(router.canPop(), isTrue);
    router.pop();
    await tester.pumpAndSettle();
    expect(find.text('/'), findsOneWidget);
  });

  testWidgets('a tab opens as itself', (tester) async {
    await pump(tester);
    openRoute(router, '/transactions?from=2026-12-01');
    await tester.pumpAndSettle();
    expect(find.text('/transactions'), findsOneWidget);
    expect(router.canPop(), isFalse);
  });
}
