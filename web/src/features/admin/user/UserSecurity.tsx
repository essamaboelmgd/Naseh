import { Badge } from '@/components/ui/Badge';
import { useState } from 'react';
import type { AdminUserDetail } from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { ACTION_LABELS } from '../labels';
import { deviceName } from './device-name';
import { ListCard } from './UserBilling';

export function UserSecurity({ detail }: { detail: AdminUserDetail }) {
  const { t, dates } = useTranslation();
  const [now] = useState(() => Date.now());
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <ListCard
        title={t('الأجهزة اللي دخل منها')}
        empty={t('مفيش أجهزة.')}
        rows={detail.sessions.map((session) => {
          const open = !session.revoked && Date.parse(session.expiresAt) > now;
          const used = session.lastUsedAt ?? session.createdAt;
          return {
            key: session.id,
            title: t(deviceName(session.userAgent)),
            note: [session.ip, `${dates.date(used)} · ${dates.time(used)}`],
            end: <Badge tone={open ? 'brand' : 'neutral'}>{t(open ? 'مفتوح' : 'مقفول')}</Badge>,
          };
        })}
      />
      <ListCard
        title={t('اللي اتعمل على الحساب')}
        empty={t('مفيش حاجة لسه.')}
        rows={detail.audit.map((entry) => ({
          key: entry.id,
          title: t(ACTION_LABELS[entry.action] ?? entry.action),
          note: [
            entry.actor?.name ?? t('أدمن'),
            `${dates.date(entry.createdAt)} · ${dates.time(entry.createdAt)}`,
          ],
        }))}
      />
    </div>
  );
}
