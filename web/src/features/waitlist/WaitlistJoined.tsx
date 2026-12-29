import { CircleCheck, Crown, MessageCircle } from 'lucide-react';
import { SITE_URL } from '@/features/marketing/page-meta';
import { buttonClass } from '@/components/ui/button-style';
import type { WaitlistPosition } from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';

const INVITE_LINK = `${SITE_URL}/waitlist/?utm_source=whatsapp&utm_medium=referral&utm_campaign=friend`;
const INVITE = 'سجّلت في ناصح، تطبيق مصري بيرتّب مصاريفك ويقولك كل يوم تقدر تصرف كام. احجز مكانك:';

function headline({ alreadyJoined, founder }: WaitlistPosition) {
  if (alreadyJoined) return 'إنت مسجل قبل كده';
  return founder ? 'إنت عضو مؤسس' : 'اتسجلت في القايمة';
}

export function WaitlistJoined({ result }: { result: WaitlistPosition }) {
  const { t } = useTranslation();
  const Icon = result.founder ? Crown : CircleCheck;
  const invite = `https://wa.me/?text=${encodeURIComponent(`${t(INVITE)} ${INVITE_LINK}`)}`;
  return (
    <div role="status" className="flex flex-col items-center gap-3 py-4 text-center">
      <span className="grid size-16 place-items-center rounded-full bg-brand-50">
        <Icon className="size-8 text-brand-600" aria-hidden />
      </span>
      <h2 className="text-h2">{t(headline(result))}</h2>
      <p className="text-body">
        {t('ترتيبك')} <b className="tabular text-brand-600">{result.position}</b>
      </p>
      {result.founder && (
        <p className="rounded-field bg-brand-50 px-4 py-3 text-body-strong text-brand-700">
          {result.alreadyJoined && `${t('إنت عضو مؤسس')}: `}
          {t('ليك 3 شهور بريميوم مجانًا وخصم 50% بعدها.')}
        </p>
      )}
      <p className="text-caption text-ink-600">{t('هنبعتلك أول ما نفتح.')}</p>
      <a
        href={invite}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonClass({
          variant: 'secondary',
          size: 'lg',
          block: true,
          className: 'mt-2',
        })}
      >
        <MessageCircle aria-hidden />
        {t('ابعت لصاحبك على واتساب')}
      </a>
    </div>
  );
}
