import { useTranslation } from '@/lib/i18n/useTranslation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { ErrorNote } from '@/components/ui/Alert';
import { messageFor } from '@/lib/api/client';
import { currentPush, disablePush, enablePush, pushConfig, supportsPush } from './browser-push';

export function PushSettings({ locale }: { locale: 'ar' | 'en' }) {
  const { t: tr } = useTranslation();
  const client = useQueryClient();
  const supported = supportsPush();
  const config = useQuery({ queryKey: ['push-config'], queryFn: pushConfig });
  const subscription = useQuery({
    queryKey: ['browser-push'],
    queryFn: currentPush,
    enabled: supported,
  });
  const change = useMutation({
    mutationFn: async () => {
      if (subscription.data) await disablePush();
      else if (config.data?.publicKey) await enablePush(config.data.publicKey);
    },
    onSettled: async () => {
      await client.invalidateQueries({ queryKey: ['browser-push'] });
    },
  });
  const available = supported && config.data?.configured;
  const english = locale === 'en';
  const labels = {
    title: tr('إشعارات المتصفح'),
    unsupported: tr('المتصفح ده مش بيدعم الإشعارات هنا'),
    loading: tr('بنراجع الإعدادات…'),
    unconfigured: tr('الإرسال لسه مش متفعّل على السيرفر'),
    enabled: tr('الإشعارات مفعّلة على المتصفح ده'),
    available: tr('استقبل تنبيهات حتى بعد قفل الصفحة'),
    enable: tr('تفعيل'),
    disable: tr('إيقاف'),
    error: tr('تعذر تحديث إشعارات المتصفح. حاول تاني.'),
  };
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader title={labels.title} />
      <div className="flex flex-wrap items-center gap-3">
        <Bell className="size-5 text-ink-600" aria-hidden />
        <p className="flex-1 text-body text-ink-600">
          {!supported
            ? labels.unsupported
            : config.isPending
              ? labels.loading
              : !config.data?.configured
                ? labels.unconfigured
                : subscription.data
                  ? labels.enabled
                  : labels.available}
        </p>
        <Button
          variant="secondary"
          disabled={!available || subscription.isPending}
          loading={change.isPending}
          onClick={() => change.mutate()}
        >
          {subscription.data ? labels.disable : labels.enable}
        </Button>
      </div>
      {change.isError && (
        <ErrorNote
          message={
            english
              ? labels.error
              : change.error instanceof Error
                ? change.error.message
                : messageFor(change.error)
          }
        />
      )}
      {config.isError && <ErrorNote message={english ? labels.error : messageFor(config.error)} />}
    </Card>
  );
}
