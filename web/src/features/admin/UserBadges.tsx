import { Badge } from '@/components/ui/Badge';
import type { AdminUserRow } from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { STATUS_LABELS } from './labels';

export function StatusBadge({ status }: { status: AdminUserRow['status'] }) {
  const { t } = useTranslation();
  return <Badge tone={status === 'ACTIVE' ? 'brand' : 'danger'}>{t(STATUS_LABELS[status])}</Badge>;
}
