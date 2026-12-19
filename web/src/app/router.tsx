import { CardsPage } from '@/features/cards/CardsPage';
import { AssistantPage } from '@/features/assistant/AssistantPage';
import { FamilyPage } from '@/features/family/FamilyPage';
import { OrganizerPage } from '@/features/organizer/OrganizerPage';
import { DailyReviewPage } from '@/features/notifications/DailyReviewPage';
import { NotificationsPage } from '@/features/notifications/NotificationsPage';
import { createBrowserRouter, Outlet } from 'react-router';
import { AdminShell, NotFound, UserShell } from './shells';
import { AuditPage } from '@/features/admin/AuditPage';
import { OverviewPage } from '@/features/admin/OverviewPage';
import { PlansPage } from '@/features/admin/PlansPage';
import { PricesPage } from '@/features/admin/PricesPage';
import { UserDetailPage } from '@/features/admin/UserDetailPage';
import { UsersPage } from '@/features/admin/UsersPage';
import { PublicOnly, RequireAdmin, RequireAuth, RequireOnboarded } from '@/features/auth/guards';
import { OnboardingPage } from '@/features/auth/OnboardingPage';
import { SignInPage } from '@/features/auth/SignInPage';
import { AccountDetailPage } from '@/features/accounts/AccountDetailPage';
import { AccountsPage } from '@/features/accounts/AccountsPage';
import { BudgetDetailPage } from '@/features/budgets/BudgetDetailPage';
import { BudgetsPage } from '@/features/budgets/BudgetsPage';
import { CapturePage } from '@/features/capture/CapturePage';
import { DebtDetailPage } from '@/features/debts/DebtDetailPage';
import { DebtsPage } from '@/features/debts/DebtsPage';
import { GoalDetailPage } from '@/features/goals/GoalDetailPage';
import { GoalsPage } from '@/features/goals/GoalsPage';
import { NetWorthPage } from '@/features/networth/NetWorthPage';
import { GoldPage } from '@/features/gold/GoldPage';
import { AlertsPage } from '@/features/alerts/AlertsPage';
import { HoldingDetailPage } from '@/features/holdings/HoldingDetailPage';
import { InvestmentsPage } from '@/features/investments/InvestmentsPage';
import { PlanPage } from '@/features/plan/PlanPage';
import { PeoplePage } from '@/features/people/PeoplePage';
import { PersonDetailPage } from '@/features/people/PersonDetailPage';
import { StatementPage } from '@/features/people/StatementPage';
import { ComingSoonPage } from '@/features/soon/ComingSoonPage';
import { SOON_TOPICS } from '@/features/soon/topics';
import { PublicSoonPage } from '@/features/soon/PublicSoonPage';
import { PublicSplitPage } from '@/features/splits/PublicSplitPage';
import { SplitBuilderPage } from '@/features/splits/SplitBuilderPage';
import { SplitDetailPage } from '@/features/splits/SplitDetailPage';
import { SplitsPage } from '@/features/splits/SplitsPage';
import { MorePage } from '@/features/more/MorePage';
import { RecurringDetailPage } from '@/features/recurring/RecurringDetailPage';
import { RecurringPage } from '@/features/recurring/RecurringPage';
import { HomePage } from '@/features/home/HomePage';
import { TransactionsPage } from '@/features/transactions/TransactionsPage';
import { TransactionPage } from '@/features/transactions/TransactionPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { SubscriptionPage } from '@/features/subscription/SubscriptionPage';

export const router = createBrowserRouter([
  {
    path: '/signin',
    element: (
      <PublicOnly>
        <SignInPage />
      </PublicOnly>
    ),
  },
  { path: '/s/:token', element: <PublicSplitPage /> },
  { path: '/soon/:topic', element: <PublicSoonPage /> },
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
          { index: true, element: <HomePage /> },
          { path: 'transactions', element: <TransactionsPage /> },
          { path: 'transactions/:id', element: <TransactionPage /> },
          { path: 'accounts', element: <AccountsPage /> },
          { path: 'accounts/:id', element: <AccountDetailPage /> },
          { path: 'cards', element: <CardsPage /> },
          { path: 'budgets', element: <BudgetsPage /> },
          { path: 'budgets/:id', element: <BudgetDetailPage /> },
          { path: 'recurring', element: <RecurringPage /> },
          { path: 'recurring/:id', element: <RecurringDetailPage /> },
          { path: 'debts', element: <DebtsPage /> },
          { path: 'debts/:id', element: <DebtDetailPage /> },
          { path: 'people', element: <PeoplePage /> },
          { path: 'people/:id', element: <PersonDetailPage /> },
          { path: 'people/:id/statement', element: <StatementPage /> },
          { path: 'splits', element: <SplitsPage /> },
          { path: 'splits/new', element: <SplitBuilderPage /> },
          { path: 'splits/:id', element: <SplitDetailPage /> },
          { path: 'more', element: <MorePage /> },
          { path: 'subscription', element: <SubscriptionPage /> },
          { path: 'settings', element: <SettingsPage /> },
          { path: 'plan', element: <PlanPage /> },
          { path: 'goals', element: <GoalsPage /> },
          { path: 'goals/:id', element: <GoalDetailPage /> },
          { path: 'net-worth', element: <NetWorthPage /> },
          { path: 'investments', element: <InvestmentsPage /> },
          { path: 'gold', element: <GoldPage /> },
          { path: 'holdings/:id', element: <HoldingDetailPage /> },
          { path: 'price-alerts', element: <AlertsPage /> },
          { path: 'naseh', element: <AssistantPage /> },
          { path: 'notifications', element: <NotificationsPage /> },
          { path: 'daily-review', element: <DailyReviewPage /> },
          { path: 'tasks', element: <OrganizerPage /> },
          { path: 'family', element: <FamilyPage /> },
          { path: 'export', element: <ComingSoonPage topic={SOON_TOPICS.export} /> },
          { path: 'import', element: <ComingSoonPage topic={SOON_TOPICS.import} /> },
          { path: 'capture', element: <CapturePage /> },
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
          { index: true, element: <OverviewPage /> },
          { path: 'users', element: <UsersPage /> },
          { path: 'users/:id', element: <UserDetailPage /> },
          { path: 'plans', element: <PlansPage /> },
          { path: 'prices', element: <PricesPage /> },
          { path: 'audit', element: <AuditPage /> },
        ],
      },
    ],
  },
  { path: '*', element: <NotFound /> },
]);
