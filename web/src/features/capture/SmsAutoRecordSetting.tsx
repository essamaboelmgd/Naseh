import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageSquare } from 'lucide-react';
import { Toggle } from '@/components/ui/Toggle';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { captureApi } from './capture-api';

const LABEL = 'سجّل العمليات من رسايل البنك تلقائيًا';

/**
 * Bank messages are read on the Android app, so the web only shows the consent
 * and lets the user turn it off.
 */
export function SmsAutoRecordSetting() {
  const { t: tr } = useTranslation();
  const client = useQueryClient();
  const settings = useQuery({
    queryKey: ['capture', 'sms-settings'],
    queryFn: captureApi.smsSettings,
  });
  const turnOff = useMutation({
    mutationFn: () => captureApi.setSmsAutoRecord(false),
    onSuccess: (data) => client.setQueryData(['capture', 'sms-settings'], data),
  });
  const on = settings.data?.autoRecord ?? false;
  const hint = settings.isError
    ? 'تعذر التحميل'
    : on
      ? `${String(settings.data?.senders.length ?? 0)} ${tr('بنك')}`
      : 'شغّله من تطبيق أندرويد';
  return (
    <div className="flex items-center gap-3 py-2">
      <MessageSquare className="size-4 shrink-0 text-ink-600" aria-hidden />
      <span className="min-w-0 flex-1 text-body">{tr(LABEL)}</span>
      <span className="text-caption text-ink-600">{on ? hint : tr(hint)}</span>
      <Toggle
        label={tr(LABEL)}
        checked={on}
        disabled={!on || turnOff.isPending}
        onChange={() => {
          turnOff.mutate();
        }}
      />
    </div>
  );
}
