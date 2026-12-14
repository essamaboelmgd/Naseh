import { createBrowserRouter, Outlet } from 'react-router';
import { AdminShell, NotFound, UserShell } from './shells';
import { AuditPage } from '@/features/admin/AuditPage';
import { OverviewPage } from '@/features/admin/OverviewPage';
import { PlansPage } from '@/features/admin/PlansPage';
import { UserDetailPage } from '@/features/admin/UserDetailPage';
import { UsersPage } from '@/features/admin/UsersPage';
import { PublicOnly, RequireAdmin, RequireAuth, RequireOnboarded } from '@/features/auth/guards';
import { OnboardingPage } from '@/features/auth/OnboardingPage';
import { SignInPage } from '@/features/auth/SignInPage';
import { AccountDetailPage } from '@/features/accounts/AccountDetailPage';
import { AccountsPage } from '@/features/accounts/AccountsPage';
import { HomePage } from '@/features/home/HomePage';
import { TransactionsPage } from '@/features/transactions/TransactionsPage';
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
          { path: 'accounts', element: <AccountsPage /> },
          { path: 'accounts/:id', element: <AccountDetailPage /> },
          { path: 'subscription', element: <SubscriptionPage /> },
          { path: 'settings', element: <SettingsPage /> },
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
          { path: 'audit', element: <AuditPage /> },
        ],
      },
    ],
  },
  { path: '*', element: <NotFound /> },
]);
