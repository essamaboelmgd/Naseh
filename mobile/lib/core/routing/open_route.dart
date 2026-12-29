import 'package:go_router/go_router.dart';

const _tabPages = {
  '/',
  '/accounts',
  '/debts',
  '/transactions',
  '/planning',
  '/naseh',
};

/// Opens a page asked for from outside the app, such as from a notification.
/// A page without the bottom bar opens above home, so there is a way back.
void openRoute(GoRouter router, String route) {
  final path = Uri.parse(route).path;
  if (_tabPages.contains(path) || path.startsWith('/planning/')) {
    router.go(route);
    return;
  }
  router
    ..go('/')
    ..push<void>(route);
}
