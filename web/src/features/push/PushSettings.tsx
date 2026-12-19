import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { ErrorNote } from '@/components/ui/Alert';
import { messageFor } from '@/lib/api/client';
import { currentPush, disablePush, enablePush, pushConfig, supportsPush } from './browser-push';

export function PushSettings() {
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
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader title="إشعارات المتصفح" />
      <div className="flex flex-wrap items-center gap-3">
        <Bell className="size-5 text-ink-600" aria-hidden />
        <p className="flex-1 text-body text-ink-600">
          {!supported
            ? 'المتصفح ده مش بيدعم الإشعارات هنا'
            : config.isPending
              ? 'بنراجع الإعدادات…'
              : !config.data?.configured
                ? 'الإرسال لسه مش متفعّل على السيرفر'
                : subscription.data
                  ? 'الإشعارات مفعّلة على المتصفح ده'
                  : 'استقبل تنبيهات حتى بعد قفل الصفحة'}
        </p>
        <Button
          variant="secondary"
          disabled={!available || subscription.isPending}
          loading={change.isPending}
          onClick={() => change.mutate()}
        >
          {subscription.data ? 'إيقاف' : 'تفعيل'}
        </Button>
      </div>
      {change.isError && (
        <ErrorNote
          message={change.error instanceof Error ? change.error.message : messageFor(change.error)}
        />
      )}
      {config.isError && <ErrorNote message={messageFor(config.error)} />}
    </Card>
  );
}
