import { useTranslation } from '@/lib/i18n/useTranslation';
import { Receipt, Send, Upload } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/button-style';
import { EmptyState } from '@/components/ui/EmptyState';
import { useRecord } from './record-context';

/** An empty month: the three ways to put the first transaction in. */
export function FirstRunEmpty() {
  const { t: translateCopy } = useTranslation();
  const record = useRecord();
  return (
    <EmptyState
      large
      icon={<Receipt />}
      title={translateCopy('شهر جديد، صفحة بيضا')}
      body={translateCopy(
        'أول ما المرتب ينزل أو تدفع أي حاجة بالكارت، هتلاقيها هنا لوحدها. أو ابدأ بإيدك:',
      )}
      action={
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          <Button
            onClick={() => {
              record({});
            }}
          >
            {translateCopy('سجّل أول عملية')}
          </Button>
          <Link to="/capture" className={buttonClass({ variant: 'secondary' })}>
            <Send className="size-[18px]" aria-hidden />
            {translateCopy('اربط تليجرام')}
          </Link>
          <Link to="/import" className={buttonClass({ variant: 'secondary' })}>
            <Upload className="size-[18px]" aria-hidden />
            {translateCopy('استورد كشف حساب')}
          </Link>
        </div>
      }
    />
  );
}
