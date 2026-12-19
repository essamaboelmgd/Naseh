import { useTranslation } from '@/lib/i18n/useTranslation';
import { Link, Navigate, useParams } from 'react-router';
import { buttonClass } from '@/components/ui/button-style';
import { Logo } from '@/components/ui/Logo';
import { ComingSoonPage } from './ComingSoonPage';
import { SOON_TOPICS } from './topics';

/** The "coming soon" page for what the sign-in screen offers before it works. */
export function PublicSoonPage() {
  const { t: tr } = useTranslation();
  const { topic } = useParams();
  const found = Object.entries(SOON_TOPICS).find(([key]) => key === topic)?.[1];
  if (!found) return <Navigate to="/signin" replace />;
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-5">
      <Logo lockup />
      <div className="w-full">
        <ComingSoonPage topic={found} />
      </div>
      <Link to="/signin" className={buttonClass({ variant: 'secondary' })}>
        {tr('رجوع')}
      </Link>
    </main>
  );
}
