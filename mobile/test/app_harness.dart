import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/localization/app_language.dart';
import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/core/routing/app_router.dart';
import 'package:naseh/core/storage/secure_store.dart';
import 'package:naseh/core/theme/app_theme.dart';
import 'package:naseh/core/tour/app_tour.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/finance/data/wealth_repository.dart';
import 'package:naseh/features/lock/application/lock_controller.dart';
import 'package:naseh/features/lock/data/biometrics.dart';

import 'design_plan_fixtures.dart';
import 'helpers.dart';
import 'wealth_fixtures.dart';

class _Session extends SessionController {
  @override
  Future<Session> build() async => SignedIn(testMe());
}

class _Unlocked extends LockController {
  @override
  Future<LockStatus> build() async => LockStatus.unlocked;
}

/// Pages whose data is not faked show their error state.
class _OfflineApi extends Fake implements ApiClient {
  @override
  dynamic noSuchMethod(Invocation invocation) =>
      throw const ApiException(0, 'NETWORK');
}

/// The signed-in, unlocked app on its real router. Returns the router.
Future<GoRouter> pumpRealApp(
  WidgetTester tester, {
  String at = '/',
  bool english = false,
  bool dark = false,
  Size size = const Size(390, 844),
  double textScale = 1,
}) async {
  tester.view
    ..physicalSize = size * 2
    ..devicePixelRatio = 2;
  addTearDown(tester.view.reset);
  if (english) {
    useAppLanguage('en');
    addTearDown(() => useAppLanguage('ar'));
  }
  final container = ProviderContainer(
    overrides: [
      sessionProvider.overrideWith(_Session.new),
      meProvider.overrideWithValue(testMe()),
      lockProvider.overrideWith(_Unlocked.new),
      secureStoreProvider.overrideWithValue(
        MemorySecureStore()..values[appTourSeenKey] = '1',
      ),
      biometricsProvider.overrideWithValue(FakeBiometrics()),
      apiClientProvider.overrideWithValue(_OfflineApi()),
      financeRepositoryProvider.overrideWithValue(DesignPlanFinance()),
      wealthRepositoryProvider.overrideWithValue(FakeWealth()),
    ],
  );
  addTearDown(container.dispose);
  await container.read(sessionProvider.future);
  await container.read(lockProvider.future);
  final router = container.read(routerProvider);
  await tester.pumpWidget(
    UncontrolledProviderScope(
      container: container,
      child: MaterialApp.router(
        debugShowCheckedModeBanner: false,
        theme: dark ? AppTheme.dark() : AppTheme.light(),
        locale: english ? const Locale('en') : const Locale('ar', 'EG'),
        supportedLocales: const [Locale('ar', 'EG'), Locale('en')],
        localizationsDelegates: GlobalMaterialLocalizations.delegates,
        builder: (context, child) => MediaQuery(
          data: MediaQuery.of(
            context,
          ).copyWith(textScaler: TextScaler.linear(textScale)),
          child: child!,
        ),
        routerConfig: router,
      ),
    ),
  );
  await tester.pumpAndSettle();
  router.go(at);
  await tester.pumpAndSettle();
  return router;
}
