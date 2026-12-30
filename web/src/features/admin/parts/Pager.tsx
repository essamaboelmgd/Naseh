import { Button } from '@/components/ui/Button';
import { useTranslation } from '@/lib/i18n/useTranslation';

export function Pager({
  page,
  pageSize,
  total,
  onChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
}) {
  const { t } = useTranslation();
  const pages = Math.ceil(total / pageSize);
  if (pages <= 1) return null;
  return (
    <nav aria-label={t('الصفحات')} className="mt-5 flex items-center justify-center gap-3">
      <Button variant="secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        {t('السابق')}
      </Button>
      <span className="tabular text-caption text-ink-600">{`${page} ${t('من')} ${pages}`}</span>
      <Button variant="secondary" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        {t('التالي')}
      </Button>
    </nav>
  );
}
