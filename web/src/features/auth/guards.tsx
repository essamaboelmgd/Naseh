import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { PageSpinner } from '@/components/ui/Spinner';
import { useMe, useSession } from './session-hooks';

const LandingPage = lazy(() =>
  import('@/features/landing/LandingPage').then((module) => ({
    default: module.LandingPage,
  })),
);

export function RequireAuth({ children }: { children: ReactNode }) {
  const { status, expired } = useSession();
  const location = useLocation();
  if (status === 'unknown') return <PageSpinner />;
  if (status === 'signed-out' && expired) return <Navigate to="/signin" replace />;
  if (status === 'signed-out' && location.pathname === '/')
    return (
      <Suspense fallback={<PageSpinner />}>
        <LandingPage />
      </Suspense>
    );
  if (status === 'signed-out')
    return <Navigate to="/signin" replace state={{ from: location.pathname }} />;
  return children;
}

export function RequireOnboarded({ children }: { children: ReactNode }) {
  const me = useMe();
  if (me.isPending) return <PageSpinner />;
  if (me.data && !me.data.user.onboarded) return <Navigate to="/setup" replace />;
  return children;
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const me = useMe();
  if (me.isPending) return <PageSpinner />;
  if (me.data?.user.role !== 'ADMIN') return <Navigate to="/" replace />;
  return children;
}

export function PublicOnly({ children }: { children: ReactNode }) {
  const { status } = useSession();
  if (status === 'unknown') return <PageSpinner />;
  if (status === 'signed-in') return <Navigate to="/" replace />;
  return children;
}
