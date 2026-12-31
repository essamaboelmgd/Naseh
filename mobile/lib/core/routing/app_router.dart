import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../features/auth/application/session_controller.dart';
import '../../features/auth/data/auth_models.dart';
import '../../features/auth/presentation/code_screen.dart';
import '../../features/auth/presentation/credential_screen.dart';
import '../../features/auth/presentation/phone_screen.dart';
import '../../features/auth/presentation/setup_screen.dart';
import '../../features/auth/presentation/welcome_screen.dart';
import '../../features/waitlist/presentation/waitlist_screen.dart';
import '../../features/accounts/presentation/account_detail_screen.dart';
import '../../features/accounts/presentation/accounts_screen.dart';
import '../../features/budgets/presentation/budget_detail_screen.dart';
import '../../features/budgets/presentation/budgets_screen.dart';
import '../../features/debts/presentation/debt_detail_screen.dart';
import '../../features/debts/presentation/debts_screen.dart';
import '../../features/debts/presentation/person_screen.dart';
import '../../features/debts/presentation/statement_screen.dart';
import '../../features/goals/presentation/goal_detail_screen.dart';
import '../../features/goals/presentation/goals_screen.dart';
import '../../features/gold/presentation/gold_screen.dart';
import '../../features/home/presentation/home_screen.dart';
import '../../features/home/presentation/home_shell.dart';
import '../../features/investments/presentation/investments_screen.dart';
import '../../features/lock/application/lock_controller.dart';
import '../../features/networth/presentation/net_worth_screen.dart';
import '../../features/lock/presentation/pin_setup_screen.dart';
import '../../features/lock/presentation/unlock_screen.dart';
import '../../features/plan/presentation/plan_screen.dart';
import '../../features/recurring/presentation/obligations_screen.dart';
import '../../features/recurring/presentation/recurring_detail_screen.dart';
import '../../features/sections/presentation/sections_screen.dart';
import '../../features/settings/presentation/settings_screen.dart';
import '../../features/settings/presentation/security_settings_screen.dart';
import '../../features/settings/presentation/identity_settings_screen.dart';
import '../../features/telegram/presentation/telegram_screen.dart';
import '../../features/assistant/presentation/assistant_screen.dart';
import '../../features/daily_review/presentation/daily_review_screen.dart';
import '../../features/family/presentation/family_screen.dart';
import '../../features/notifications/presentation/notifications_screen.dart';
import '../../features/organizer/presentation/organizer_screen.dart';
import '../../features/habits/presentation/habits_screen.dart';
import '../../features/splits/presentation/split_builder_screen.dart';
import '../../features/splits/presentation/split_detail_screen.dart';
import '../../features/splits/presentation/splits_screen.dart';
import '../../features/subscription/presentation/subscription_screen.dart';
import '../../features/transactions/presentation/transaction_detail_screen.dart';
import '../../features/transactions/presentation/transactions_screen.dart';
import 'not_found_screen.dart';
import 'open_route.dart';
import 'splash_screen.dart';

const _signedOutRoutes = {
  '/welcome',
  '/phone',
  '/code',
  '/email',
  '/password',
  '/waitlist',
};
const _gateRoutes = {
  '/splash',
  '/setup',
  '/pin/setup',
  '/unlock',
  ..._signedOutRoutes,
};

/// Where the user must be, given the session and lock state.
/// Returns null when [location] is already allowed.
@visibleForTesting
String? resolveRedirect({
  required String location,
  required AsyncValue<Session> session,
  required AsyncValue<LockStatus> lock,
}) {
  if (!session.hasValue) return location == '/splash' ? null : '/splash';

  final current = session.requireValue;
  if (current is! SignedIn) {
    return _signedOutRoutes.contains(location) ? null : '/welcome';
  }
  if (!current.me.user.onboarded) return location == '/setup' ? null : '/setup';

  if (!lock.hasValue) return location == '/splash' ? null : '/splash';
  return switch (lock.requireValue) {
    LockStatus.needsPin => location == '/pin/setup' ? null : '/pin/setup',
    LockStatus.locked => location == '/unlock' ? null : '/unlock',
    LockStatus.unlocked => _gateRoutes.contains(location) ? '/' : null,
  };
}

final routerProvider = Provider<GoRouter>((ref) {
  final refresh = ValueNotifier(0);
  ref
    ..listen(
      sessionProvider.select((session) {
        final user = session.value is SignedIn
            ? (session.value as SignedIn).me.user
            : null;
        return (session.hasValue, user?.id, user?.onboarded);
      }),
      (_, _) => refresh.value++,
    )
    ..listen(lockProvider, (_, _) => refresh.value++)
    ..onDispose(refresh.dispose);

  final router = GoRouter(
    initialLocation: '/splash',
    refreshListenable: refresh,
    errorBuilder: (_, _) => const NotFoundScreen(),
    redirect: (context, state) => resolveRedirect(
      location: state.matchedLocation,
      session: ref.read(sessionProvider),
      lock: ref.read(lockProvider),
    ),
    routes: [
      GoRoute(path: '/splash', builder: (_, _) => const SplashScreen()),
      GoRoute(path: '/welcome', builder: (_, _) => const WelcomeScreen()),
      GoRoute(path: '/phone', builder: (_, _) => const PhoneScreen()),
      GoRoute(
        path: '/waitlist',
        builder: (_, state) =>
            WaitlistScreen(initialPhone: state.extra as String?),
      ),
      GoRoute(
        path: '/email',
        builder: (_, _) => const CredentialScreen(email: true),
      ),
      GoRoute(
        path: '/password',
        builder: (_, _) => const CredentialScreen(email: false),
      ),
      GoRoute(
        path: '/code',
        redirect: (_, state) => state.extra is CodeSent ? null : '/phone',
        builder: (_, state) => CodeScreen(sent: state.extra! as CodeSent),
      ),
      GoRoute(path: '/setup', builder: (_, _) => const SetupScreen()),
      GoRoute(path: '/pin/setup', builder: (_, _) => const PinSetupScreen()),
      GoRoute(path: '/unlock', builder: (_, _) => const UnlockScreen()),
      StatefulShellRoute.indexedStack(
        builder: (_, _, shell) => HomeShell(shell: shell),
        branches: [
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/',
                builder: (_, _) => const HomeScreen(),
                routes: [
                  GoRoute(
                    path: 'accounts',
                    builder: (_, _) => const AccountsScreen(),
                  ),
                  GoRoute(
                    path: 'debts',
                    builder: (_, _) => const DebtsScreen(),
                  ),
                ],
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/transactions',
                builder: (_, state) => TransactionsScreen(
                  initialFrom: DateTime.tryParse(
                    state.uri.queryParameters['from'] ?? '',
                  ),
                  initialTo: DateTime.tryParse(
                    state.uri.queryParameters['to'] ?? '',
                  ),
                ),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/planning',
                builder: (_, _) => const SectionsScreen(),
                routes: [
                  GoRoute(path: 'plan', builder: (_, _) => const PlanScreen()),
                  GoRoute(
                    path: 'budgets',
                    builder: (_, _) => const BudgetsScreen(),
                  ),
                  GoRoute(
                    path: 'goals',
                    builder: (_, _) => const GoalsScreen(),
                  ),
                  GoRoute(
                    path: 'net-worth',
                    builder: (_, _) => const NetWorthScreen(),
                  ),
                  GoRoute(
                    path: 'investments',
                    builder: (_, _) => const InvestmentsScreen(),
                  ),
                  GoRoute(
                    path: 'obligations',
                    builder: (_, _) => const ObligationsScreen(),
                  ),
                ],
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/naseh',
                builder: (_, _) => const AssistantScreen(),
              ),
            ],
          ),
        ],
      ),
      GoRoute(
        path: '/daily-review',
        builder: (_, _) => const DailyReviewScreen(),
      ),
      GoRoute(path: '/family', builder: (_, _) => const FamilyScreen()),
      GoRoute(
        path: '/notifications',
        builder: (context, _) => NotificationsScreen(
          onSettings: () => context.push('/settings'),
          onOpen: (route) => openRoute(GoRouter.of(context), route, over: true),
        ),
      ),
      GoRoute(path: '/tasks', builder: (_, _) => const OrganizerScreen()),
      GoRoute(path: '/habits', builder: (_, _) => const HabitsScreen()),
      GoRoute(
        path: '/accounts/:id/transactions',
        builder: (_, state) =>
            TransactionsScreen(accountId: state.pathParameters['id']),
      ),
      GoRoute(path: '/gold', builder: (_, _) => const GoldScreen()),
      GoRoute(path: '/settings', builder: (_, _) => const SettingsScreen()),
      GoRoute(
        path: '/settings/identities',
        builder: (_, _) => const IdentitySettingsScreen(),
      ),
      GoRoute(
        path: '/settings/identities/email',
        builder: (_, _) => const LinkContactScreen(email: true),
      ),
      GoRoute(
        path: '/settings/identities/phone',
        builder: (_, _) => const LinkContactScreen(email: false),
      ),
      GoRoute(
        path: '/settings/security',
        builder: (_, _) => const SecuritySettingsScreen(),
      ),
      GoRoute(
        path: '/settings/pin',
        builder: (_, _) => const PinSetupScreen(changing: true),
      ),
      GoRoute(path: '/telegram', builder: (_, _) => const TelegramScreen()),
      GoRoute(
        path: '/budgets/:id',
        builder: (_, state) =>
            BudgetDetailScreen(id: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/goals/:id',
        builder: (_, state) =>
            GoalDetailScreen(id: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/recurring/:id',
        builder: (_, state) =>
            RecurringDetailScreen(id: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/debts/:id',
        builder: (_, state) =>
            DebtDetailScreen(id: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/people/:id',
        builder: (_, state) => PersonScreen(id: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/people/:id/statement',
        builder: (_, state) => StatementScreen(id: state.pathParameters['id']!),
      ),
      GoRoute(path: '/splits', builder: (_, _) => const SplitsScreen()),
      GoRoute(
        path: '/splits/new',
        builder: (_, _) => const SplitBuilderScreen(),
      ),
      GoRoute(
        path: '/splits/:id',
        builder: (_, state) =>
            SplitDetailScreen(id: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/transactions/:id',
        builder: (_, state) =>
            TransactionDetailScreen(id: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/accounts/:id',
        builder: (_, state) =>
            AccountDetailScreen(id: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/subscription',
        builder: (_, _) => const SubscriptionScreen(),
      ),
    ],
  );
  ref.onDispose(router.dispose);
  return router;
});
