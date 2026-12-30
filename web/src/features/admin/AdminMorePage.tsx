import { ChevronLeft } from 'lucide-react';
import { Link } from 'react-router';
import { ADMIN_NAV } from '@/app/admin-nav';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card } from '@/components/ui/Card';
import { useTranslation } from '@/lib/i18n/useTranslation';

export function AdminMorePage() {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader title={t('المزيد')} />
      <div className="flex flex-col gap-6">
        {ADMIN_NAV.map((group) => (
          <section key={group.label} className="flex flex-col gap-2">
            <h2 className="text-caption-medium text-ink-600">{t(group.label)}</h2>
            <Card className="overflow-hidden">
              <ul className="divide-y divide-line-default">
                {group.items.map(({ to, label, icon: Icon }) => (
                  <li key={to}>
                    <Link
                      to={to}
                      className="flex min-h-13 items-center gap-3 px-4 text-body hover:bg-bg-soft"
                    >
                      <Icon className="size-5 text-ink-600" aria-hidden />
                      <span className="flex-1">{t(label)}</span>
                      <ChevronLeft className="size-4 text-ink-400 ltr:rotate-180" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          </section>
        ))}
      </div>
    </>
  );
}
