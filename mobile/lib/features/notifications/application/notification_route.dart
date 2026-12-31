/// Pages of the web app and where each one lives in this app.
const _routes = {
  '/': '/',
  '/transactions': '/transactions',
  '/accounts': '/accounts',
  '/cards': '/accounts',
  '/budgets': '/planning/budgets',
  '/plan': '/planning/plan',
  '/planning': '/planning/plan',
  '/recurring': '/planning/obligations',
  '/goals': '/planning/goals',
  '/net-worth': '/planning/net-worth',
  '/investments': '/planning/investments',
  '/price-alerts': '/gold',
  '/gold': '/gold',
  '/debts': '/debts',
  '/people': '/debts',
  '/splits': '/splits',
  '/family': '/family',
  '/naseh': '/naseh',
  '/daily-review': '/daily-review',
  '/tasks': '/tasks',
  '/subscription': '/subscription',
  '/settings': '/settings',
};

/// The page to open for a notification's link, or null for anything that is
/// not a known page of the app.
String? notificationRoute(String? link) => link == null ? null : _routes[link];
