import { createBrowserRouter, Navigate, Outlet } from 'react-router';
import { AdminShell, NotFound, UserShell } from './shells';
import { PublicOnly, RequireAdmin, RequireAuth, RequireOnboarded } from '@/features/auth/guards';
import { OnboardingPage } from '@/features/auth/OnboardingPage';
import { SignInEntry } from '@/features/waitlist/SignInEntry';
import type { PublicInfoKind } from '@/features/public-info';

const publicInfo = (kind: PublicInfoKind) => async () => {
  const { PublicInfoPage } = await import('@/features/public-info');
  return { Component: () => <PublicInfoPage kind={kind} /> };
};

export const router = createBrowserRouter([
  {
    path: '/welcome',
    lazy: async () => ({ Component: (await import('@/features/landing/LandingPage')).LandingPage }),
  },
  { path: '/privacy', lazy: publicInfo('privacy') },
  { path: '/terms', lazy: publicInfo('terms') },
  { path: '/help', lazy: publicInfo('help') },
  { path: '/download', lazy: publicInfo('download') },
  {
    path: '/signin',
    element: (
      <PublicOnly>
        <SignInEntry />
      </PublicOnly>
    ),
  },
  {
    path: '/waitlist',
    lazy: async () => ({
      Component: (await import('@/features/waitlist/WaitlistPage')).WaitlistRoute,
    }),
  },
  {
    path: '/s/:token',
    lazy: async () => ({
      Component: (await import('@/features/splits/PublicSplitPage')).PublicSplitPage,
    }),
  },
  {
    path: '/setup',
    element: (
      <RequireAuth>
        <OnboardingPage />
      </RequireAuth>
    ),
  },
  {
    element: (
      <RequireAuth>
        <RequireOnboarded>
          <Outlet />
        </RequireOnboarded>
      </RequireAuth>
    ),
    children: [
      {
        element: <UserShell />,
        children: [
          {
            index: true,
            lazy: async () => ({ Component: (await import('@/features/home/HomePage')).HomePage }),
          },
          {
            path: 'transactions',
            lazy: async () => ({
              Component: (await import('@/features/transactions/TransactionsPage'))
                .TransactionsPage,
            }),
          },
          {
            path: 'drafts',
            lazy: async () => ({
              Component: (await import('@/features/offline/DraftsPage')).DraftsPage,
            }),
          },
          {
            path: 'transactions/:id',
            lazy: async () => ({
              Component: (await import('@/features/transactions/TransactionPage')).TransactionPage,
            }),
          },
          {
            path: 'accounts',
            lazy: async () => ({
              Component: (await import('@/features/accounts/AccountsPage')).AccountsPage,
            }),
          },
          {
            path: 'accounts/:id',
            lazy: async () => ({
              Component: (await import('@/features/accounts/AccountDetailPage')).AccountDetailPage,
            }),
          },
          {
            path: 'cards',
            lazy: async () => ({
              Component: (await import('@/features/cards/CardsPage')).CardsPage,
            }),
          },
          {
            path: 'categories',
            lazy: async () => ({
              Component: (await import('@/features/categories/CategoriesPage')).CategoriesPage,
            }),
          },
          {
            path: 'budgets',
            lazy: async () => ({
              Component: (await import('@/features/budgets/BudgetsPage')).BudgetsPage,
            }),
          },
          {
            path: 'budgets/:id',
            lazy: async () => ({
              Component: (await import('@/features/budgets/BudgetDetailPage')).BudgetDetailPage,
            }),
          },
          {
            path: 'recurring',
            lazy: async () => ({
              Component: (await import('@/features/recurring/RecurringPage')).RecurringPage,
            }),
          },
          {
            path: 'recurring/:id',
            lazy: async () => ({
              Component: (await import('@/features/recurring/RecurringDetailPage'))
                .RecurringDetailPage,
            }),
          },
          {
            path: 'debts',
            lazy: async () => ({
              Component: (await import('@/features/debts/DebtsPage')).DebtsPage,
            }),
          },
          {
            path: 'debts/:id',
            lazy: async () => ({
              Component: (await import('@/features/debts/DebtDetailPage')).DebtDetailPage,
            }),
          },
          {
            path: 'people',
            lazy: async () => ({
              Component: (await import('@/features/people/PeoplePage')).PeoplePage,
            }),
          },
          {
            path: 'people/:id',
            lazy: async () => ({
              Component: (await import('@/features/people/PersonDetailPage')).PersonDetailPage,
            }),
          },
          {
            path: 'people/:id/statement',
            lazy: async () => ({
              Component: (await import('@/features/people/StatementPage')).StatementPage,
            }),
          },
          {
            path: 'splits',
            lazy: async () => ({
              Component: (await import('@/features/splits/SplitsPage')).SplitsPage,
            }),
          },
          {
            path: 'splits/new',
            lazy: async () => ({
              Component: (await import('@/features/splits/SplitBuilderPage')).SplitBuilderPage,
            }),
          },
          {
            path: 'splits/:id',
            lazy: async () => ({
              Component: (await import('@/features/splits/SplitDetailPage')).SplitDetailPage,
            }),
          },
          {
            path: 'more',
            lazy: async () => ({ Component: (await import('@/features/more/MorePage')).MorePage }),
          },
          {
            path: 'subscription',
            lazy: async () => ({
              Component: (await import('@/features/subscription/SubscriptionPage'))
                .SubscriptionPage,
            }),
          },
          {
            path: 'settings',
            lazy: async () => ({
              Component: (await import('@/features/settings/SettingsPage')).SettingsPage,
            }),
          },
          {
            path: 'plan',
            lazy: async () => ({ Component: (await import('@/features/plan/PlanPage')).PlanPage }),
          },
          {
            path: 'goals',
            lazy: async () => ({
              Component: (await import('@/features/goals/GoalsPage')).GoalsPage,
            }),
          },
          {
            path: 'goals/:id',
            lazy: async () => ({
              Component: (await import('@/features/goals/GoalDetailPage')).GoalDetailPage,
            }),
          },
          {
            path: 'net-worth',
            lazy: async () => ({
              Component: (await import('@/features/networth/NetWorthPage')).NetWorthPage,
            }),
          },
          {
            path: 'investments',
            lazy: async () => ({
              Component: (await import('@/features/investments/InvestmentsPage')).InvestmentsPage,
            }),
          },
          {
            path: 'gold',
            lazy: async () => ({ Component: (await import('@/features/gold/GoldPage')).GoldPage }),
          },
          {
            path: 'holdings/:id',
            lazy: async () => ({
              Component: (await import('@/features/holdings/HoldingDetailPage')).HoldingDetailPage,
            }),
          },
          {
            path: 'price-alerts',
            lazy: async () => ({
              Component: (await import('@/features/alerts/AlertsPage')).AlertsPage,
            }),
          },
          {
            path: 'naseh',
            lazy: async () => ({
              Component: (await import('@/features/assistant/AssistantPage')).AssistantPage,
            }),
          },
          {
            path: 'notifications',
            lazy: async () => ({
              Component: (await import('@/features/notifications/NotificationsPage'))
                .NotificationsPage,
            }),
          },
          {
            path: 'daily-review',
            lazy: async () => ({
              Component: (await import('@/features/notifications/DailyReviewPage')).DailyReviewPage,
            }),
          },
          {
            path: 'tasks',
            lazy: async () => ({
              Component: (await import('@/features/organizer/OrganizerPage')).OrganizerPage,
            }),
          },
          {
            path: 'habits',
            lazy: async () => ({
              Component: (await import('@/features/habits/HabitsPage')).HabitsPage,
            }),
          },
          {
            path: 'family',
            lazy: async () => ({
              Component: (await import('@/features/family/FamilyPage')).FamilyPage,
            }),
          },
          { path: 'export', element: <Navigate to="/settings#data" replace /> },
          { path: 'import', element: <Navigate to="/capture?source=statement" replace /> },
          {
            path: 'capture',
            lazy: async () => ({
              Component: (await import('@/features/capture/CapturePage')).CapturePage,
            }),
          },
        ],
      },
      {
        path: 'admin',
        element: (
          <RequireAdmin>
            <AdminShell />
          </RequireAdmin>
        ),
        children: [
          {
            index: true,
            lazy: async () => ({
              Component: (await import('@/features/admin/OverviewPage')).OverviewPage,
            }),
          },
          {
            path: 'users',
            lazy: async () => ({
              Component: (await import('@/features/admin/UsersPage')).UsersPage,
            }),
          },
          {
            path: 'users/:id',
            lazy: async () => ({
              Component: (await import('@/features/admin/UserDetailPage')).UserDetailPage,
            }),
          },
          {
            path: 'plans',
            lazy: async () => ({
              Component: (await import('@/features/admin/PlansPage')).PlansPage,
            }),
          },
          {
            path: 'orders',
            lazy: async () => ({
              Component: (await import('@/features/admin/OrdersPage')).OrdersPage,
            }),
          },
          {
            path: 'promo-codes',
            lazy: async () => ({
              Component: (await import('@/features/admin/PromoCodesPage')).PromoCodesPage,
            }),
          },
          {
            path: 'offers',
            lazy: async () => ({
              Component: (await import('@/features/admin/OffersPage')).OffersPage,
            }),
          },
          {
            path: 'payment-methods',
            lazy: async () => ({
              Component: (await import('@/features/admin/PaymentMethodsPage')).PaymentMethodsPage,
            }),
          },
          {
            path: 'finance',
            lazy: async () => ({
              Component: (await import('@/features/admin/FinancePage')).FinancePage,
            }),
          },
          {
            path: 'marketing',
            lazy: async () => ({
              Component: (await import('@/features/admin/MarketingPage')).MarketingPage,
            }),
          },
          {
            path: 'analytics',
            lazy: async () => ({
              Component: (await import('@/features/admin/AnalyticsPage')).AnalyticsPage,
            }),
          },
          {
            path: 'blocks',
            lazy: async () => ({
              Component: (await import('@/features/admin/BlocksPage')).BlocksPage,
            }),
          },
          {
            path: 'broadcasts',
            lazy: async () => ({
              Component: (await import('@/features/admin/BroadcastsPage')).BroadcastsPage,
            }),
          },
          {
            path: 'more',
            lazy: async () => ({
              Component: (await import('@/features/admin/AdminMorePage')).AdminMorePage,
            }),
          },
          {
            path: 'prices',
            lazy: async () => ({
              Component: (await import('@/features/admin/PricesPage')).PricesPage,
            }),
          },
          {
            path: 'investment-types',
            lazy: async () => ({
              Component: (await import('@/features/admin/InvestmentTypesPage')).InvestmentTypesPage,
            }),
          },
          {
            path: 'waitlist',
            lazy: async () => ({
              Component: (await import('@/features/admin/WaitlistAdminPage')).WaitlistAdminPage,
            }),
          },
          {
            path: 'audit',
            lazy: async () => ({
              Component: (await import('@/features/admin/AuditPage')).AuditPage,
            }),
          },
        ],
      },
    ],
  },
  { path: '*', element: <NotFound /> },
]);
