import { useTranslation } from '@/lib/i18n/useTranslation';
import { Sparkles } from 'lucide-react';
import { Link } from 'react-router';

export function AdvisorCard() {
  const { t: tr } = useTranslation();
  return (
    <Link to="/naseh" className="flex flex-col gap-2.5 rounded-md bg-brand-50 p-4">
      <span className="flex items-center gap-2">
        <span className="grid size-[30px] place-items-center rounded-xs bg-brand-500 text-white">
          <Sparkles className="size-4" aria-hidden />
        </span>
        <span className="text-h3">{tr('ناصح بيقولك')}</span>
      </span>
      <span className="text-body">{tr('اسأل ناصح عن مصاريفك وخطتك المالية.')}</span>
    </Link>
  );
}

export { AdvisorCard as AdvisorSoon };
