import { useTranslation } from '@/lib/i18n/useTranslation';
import { MessageSquare, Pencil, Settings } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageError } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/button-style';
import { PageSpinner } from '@/components/ui/Spinner';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { messageFor } from '@/lib/api/client';
import { BucketsCard } from './BucketsCard';
import { EmergencyCard } from './EmergencyCard';
import { HealthCard } from './HealthGauge';
import { InsightCards } from './InsightCards';
import { PillarsPhone, StrategyPhone } from './PillarsPhone';
import { PlanSettingsDialog } from './PlanSettingsDialog';
import { TimelineCard } from './TimelineCard';
import { usePlan, useUpdatePlan } from './hooks';

export function PlanPage() {
  const { t: tr } = useTranslation();
  const plan = usePlan();
  const update = useUpdatePlan();
  const desktop = useMediaQuery('(min-width: 1024px)');
  const [editing, setEditing] = useState(false);

  if (plan.isPending) return <PageSpinner />;
  if (plan.isError) return <PageError message={messageFor(plan.error)} />;
  const data = plan.data;
  const edit = () => {
    setEditing(true);
  };

  return (
    <>
      <div className="relative">
        <PageHeader
          title={tr('خطتك المالية')}
          description={tr('بتتعمل لوحدها من مرتبك والتزاماتك')}
          deskDescription
          className="max-lg:mb-3.5"
          action={
            desktop && (
              <>
                <Link to="/naseh" className={buttonClass({ className: 'gap-2' })}>
                  {tr('اسأل ناصح عن خطتك')}
                  <MessageSquare aria-hidden />
                </Link>
                <Button variant="secondary" icon={<Pencil />} onClick={edit}>
                  {tr('عدّل الخطة')}
                </Button>
              </>
            )
          }
        />
        {!desktop && (
          <button
            type="button"
            aria-label={tr('عدّل الخطة')}
            onClick={edit}
            className="absolute end-0 top-0 grid size-10 place-items-center rounded-full bg-bg-surface"
          >
            <Settings className="size-5" aria-hidden />
          </button>
        )}
      </div>

      <div className="flex flex-col gap-5 max-lg:gap-6">
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.9fr)_minmax(0,1fr)] xl:grid-cols-[420px_minmax(0,1fr)_300px]">
          <HealthCard health={data.health} />
          <div className="hidden lg:contents">
            <BucketsCard plan={data} />
            <EmergencyCard plan={data} />
          </div>
        </div>
        <PillarsPhone components={data.health.components} />
        <StrategyPhone
          plan={data}
          pending={update.isPending}
          onPick={(strategy) => {
            if (strategy !== data.settings.strategy) update.mutate({ strategy });
          }}
        />
        <div className="hidden lg:block">
          <TimelineCard plan={data} />
        </div>
        <div className="hidden lg:block">
          <InsightCards insights={data.insights} />
        </div>
      </div>

      {editing && (
        <PlanSettingsDialog
          plan={data}
          onClose={() => {
            setEditing(false);
          }}
        />
      )}
    </>
  );
}
