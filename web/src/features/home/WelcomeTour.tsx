import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { useTranslation } from '@/lib/i18n/useTranslation';

const STEPS = [
  ['الرئيسية', 'هنا هتشوف ملخص الدخل والصرف وتقدر تعرف المتاح للصرف.'],
  ['الحسابات', 'ضيف حساباتك من صفحة الحسابات وراجع أرصدتها.'],
  ['سجّل عملية', 'استخدم زر التسجيل لإضافة دخل أو مصروف أو تحويل ومراجعته قبل الحفظ.'],
  ['الخطة', 'تابع الميزانيات والأهداف والمدفوعات من صفحات الخطة.'],
  ['المسودات', 'لو مش متصل، تقدر تحفظ مسودة عملية على الجهاز وتراجعها قبل إرسالها.'],
  ['التنبيهات', 'فعّل إشعارات الجهاز من الإعدادات لو حابب تستقبل التذكيرات.'],
] as const;

export function WelcomeTour({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const [step, setStep] = useState(0);
  const current = STEPS[step] ?? STEPS[0];
  const close = () => {
    setStep(0);
    onClose();
  };
  return (
    <Dialog
      open={open}
      onClose={close}
      title={t('جولة ناصح')}
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            {t('تخطي')}
          </Button>
          {step > 0 && (
            <Button variant="secondary" onClick={() => setStep(step - 1)}>
              {t('رجوع')}
            </Button>
          )}
          <Button onClick={() => (step === STEPS.length - 1 ? close() : setStep(step + 1))}>
            {t(step === STEPS.length - 1 ? 'تم' : 'التالي')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-caption-medium text-ink-600">
          {t('خطوة')} {step + 1} {t('من')} {STEPS.length}
        </p>
        <h3 className="text-h2">{t(current[0])}</h3>
        <p className="text-body text-ink-600">{t(current[1])}</p>
      </div>
    </Dialog>
  );
}
