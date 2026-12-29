import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { Bell, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { DetailShell } from '@/components/layout/DetailShell';
import { PageError } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageSpinner } from '@/components/ui/Spinner';
import { Toggle } from '@/components/ui/Toggle';
import { MutationError } from '@/features/finance/MutationError';
import { AssetTile } from '@/features/holdings/AssetTile';
import { useDeleteAlert, usePriceAlerts, useUpdateAlert } from '@/features/holdings/hooks';
import { messageFor, type PriceAlert } from '@/lib/api/client';
import { formatAmount } from '@/lib/format';
import { ALERT_NOUN, countNoun } from '@/lib/plural';
import { AlertDialog } from './AlertDialog';
import { STATUS_LABEL, alertSentence, alertTitle } from './alert-text';

function AlertRow({
  alert,
  onEdit,
  onToggle,
  onDelete,
  confirming,
}: {
  alert: PriceAlert;
  onEdit: () => void;
  onToggle: (enabled: boolean) => void;
  onDelete: () => void;
  confirming: boolean;
}) {
  const { t: tr } = useTranslation();
  const price =
    alert.currentPrice === null
      ? null
      : say(
          `السعر دلوقتي ${formatAmount(alert.currentPrice)}`,
          `Current price: ${formatAmount(alert.currentPrice)} EGP`,
        );
  return (
    <li className="flex min-w-0 flex-wrap items-center gap-3 py-3.5">
      <AssetTile icon={Bell} tone={alert.status === 'TRIGGERED' ? 'amber' : 'green'} />
      <div className="flex min-w-0 flex-1 basis-[calc(100%-4rem)] flex-col sm:basis-auto">
        <span className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="text-body-strong">{alertTitle(alert)}</span>
          <Badge tone={alert.status === 'TRIGGERED' ? 'warning' : 'neutral'}>
            {tr(STATUS_LABEL[alert.status])}
          </Badge>
        </span>
        <span className="text-caption text-ink-600">
          {[alertSentence(alert), price].filter(Boolean).join(' · ')}
        </span>
      </div>
      <button
        type="button"
        aria-label={say(`عدّل تنبيه ${alertTitle(alert)}`, `Edit alert ${alertTitle(alert)}`)}
        onClick={onEdit}
        className="grid size-9 place-items-center rounded-full text-ink-400 hover:bg-bg-soft hover:text-ink-900 max-sm:ms-auto"
      >
        <Pencil className="size-4" aria-hidden />
      </button>
      <button
        type="button"
        aria-label={
          confirming
            ? tr('أكيد؟ اضغط تاني للمسح')
            : say(`امسح تنبيه ${alertTitle(alert)}`, `Delete alert ${alertTitle(alert)}`)
        }
        onClick={onDelete}
        className={
          confirming
            ? 'rounded-pill bg-danger-50 px-3 py-1.5 text-caption-medium text-danger-600'
            : 'grid size-9 place-items-center rounded-full text-ink-400 hover:bg-bg-soft hover:text-danger-600'
        }
      >
        {confirming ? tr('أكيد؟') : <Trash2 className="size-4" aria-hidden />}
      </button>
      <Toggle
        label={say(`شغّل تنبيه ${alertTitle(alert)}`, `Enable alert ${alertTitle(alert)}`)}
        checked={alert.status === 'ACTIVE'}
        onChange={onToggle}
      />
    </li>
  );
}

/** Every price alert in one list: switch it, change its target or remove it. */
export function AlertsPage() {
  const { t: tr } = useTranslation();
  const alerts = usePriceAlerts();
  const update = useUpdateAlert();
  const remove = useDeleteAlert();
  const [editing, setEditing] = useState<PriceAlert | 'new' | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  if (alerts.isPending) return <PageSpinner />;
  if (alerts.isError) return <PageError message={messageFor(alerts.error)} />;
  const list = alerts.data.alerts;

  return (
    <>
      <DetailShell
        backTo="/investments"
        backLabel={tr('استثماراتك')}
        compactActions
        actions={
          <Button
            icon={<Plus />}
            onClick={() => {
              setEditing('new');
            }}
          >
            {tr('تنبيه جديد')}
          </Button>
        }
        main={
          <>
            <div className="flex flex-col gap-0.5">
              <h1 className="text-h1">{tr('تنبيهات الأسعار')}</h1>
              <p className="text-body text-ink-600">
                {list.length === 0
                  ? tr('هننبهك لما أي سعر يوصل للرقم اللي تحدده.')
                  : `${say('عندك', 'You have')} ${countNoun(list.length, ALERT_NOUN)}`}
              </p>
            </div>
            <Card className="min-w-0 px-5">
              {list.length === 0 ? (
                <EmptyState
                  icon={<Bell className="size-6" />}
                  title={tr('مفيش تنبيهات لسه')}
                  body={tr('اختار الدهب أو سهم أو عملة وحدد السعر، وهنبعتلك لما يوصل.')}
                  action={
                    <Button
                      icon={<Plus />}
                      onClick={() => {
                        setEditing('new');
                      }}
                    >
                      {tr('تنبيه جديد')}
                    </Button>
                  }
                />
              ) : (
                <ul className="divide-y divide-line-default">
                  {list.map((alert) => (
                    <AlertRow
                      key={alert.id}
                      alert={alert}
                      confirming={confirmId === alert.id}
                      onEdit={() => {
                        setEditing(alert);
                      }}
                      onToggle={(enabled) => {
                        update.mutate({ id: alert.id, body: { enabled } });
                      }}
                      onDelete={() => {
                        if (confirmId === alert.id) {
                          remove.mutate(alert.id, {
                            onSettled: () => {
                              setConfirmId(null);
                            },
                          });
                        } else {
                          setConfirmId(alert.id);
                        }
                      }}
                    />
                  ))}
                </ul>
              )}
            </Card>
          </>
        }
        footer={<MutationError error={update.error ?? remove.error} />}
      />
      {editing && (
        <AlertDialog
          {...(editing === 'new' ? {} : { alert: editing })}
          onClose={() => {
            setEditing(null);
          }}
        />
      )}
    </>
  );
}
