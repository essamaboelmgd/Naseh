import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/routing/not_found_screen.dart';
import 'package:naseh/core/theme/app_theme.dart';

import '../../helpers.dart';

void main() {
  testWidgets('an unknown route shows not found and the button opens home', (
    tester,
  ) async {
    usePhoneScreen(tester);
    final router = GoRouter(
      initialLocation: '/unknown-review-route',
      routes: [
        GoRoute(
          path: '/',
          builder: (_, _) => const Scaffold(body: Text('home-page')),
        ),
      ],
      errorBuilder: (_, _) => const NotFoundScreen(),
    );
    addTearDown(router.dispose);

    await tester.pumpWidget(
      MaterialApp.router(
        debugShowCheckedModeBanner: false,
        theme: AppTheme.light(),
        locale: const Locale('ar', 'EG'),
        supportedLocales: const [Locale('ar', 'EG')],
        localizationsDelegates: GlobalMaterialLocalizations.delegates,
        routerConfig: router,
      ),
    );
    await tester.pumpAndSettle();

    expect(find.byType(NotFoundScreen), findsOneWidget);
    expect(find.text('الصفحة دي مش موجودة'), findsOneWidget);
    await tester.tap(find.text('ارجع للرئيسية'));
    await tester.pumpAndSettle();
    expect(find.text('home-page'), findsOneWidget);
  });
}
