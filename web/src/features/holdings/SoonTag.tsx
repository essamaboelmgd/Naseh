import { useTranslation } from '@/lib/i18n/useTranslation';

export function SoonTag() {
  const { t } = useTranslation();
  return (
    <span className="rounded-pill bg-violet-50 px-2 py-0.5 text-micro font-semibold text-violet-600">
      {t('قريبًا')}
    </span>
  );
}
