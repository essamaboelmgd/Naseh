import { useState, type SubmitEvent } from 'react';
import { CircleCheck } from 'lucide-react';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { messageFor } from '@/lib/api/client';
import { useJoinWaitlist } from './hooks';

const MIN_PHONE_LENGTH = 10;

export function WaitlistForm({
  t,
  standalone = false,
}: {
  t: (text: string) => string;
  standalone?: boolean;
}) {
  const join = useJoinWaitlist();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');

  if (join.data) {
    return (
      <div role="status" className="flex flex-col items-center gap-3 py-6 text-center">
        <span className="grid size-16 place-items-center rounded-full bg-brand-50">
          <CircleCheck className="size-9 text-brand-600" aria-hidden />
        </span>
        <h3 className="text-h3">{t('اتسجلت في القايمة')}</h3>
        <p className="text-body">
          {t('ترتيبك')} <b className="tabular text-brand-600">{join.data.position}</b>
        </p>
        <p className="text-caption text-ink-600">{t('هنبعتلك أول ما نفتح.')}</p>
      </div>
    );
  }

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    join.mutate({
      name: name.trim(),
      phone,
      ...(email.trim() ? { email: email.trim() } : {}),
      source: 'web',
    });
  };
  const ready = name.trim().length >= 2 && phone.trim().length >= MIN_PHONE_LENGTH;

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <Input
        label={t('الاسم')}
        name="name"
        autoComplete="name"
        maxLength={80}
        value={name}
        onChange={(event) => {
          setName(event.target.value);
        }}
        required
      />
      <Input
        label={t('رقم الموبايل')}
        name="phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        placeholder="010 1234 5678"
        icon={
          <span dir="ltr" className="text-caption-medium text-ink-600">
            +20
          </span>
        }
        dir="ltr"
        value={phone}
        onChange={(event) => {
          setPhone(event.target.value);
        }}
        required
      />
      <Input
        label={t('الإيميل (اختياري)')}
        name="email"
        type="email"
        autoComplete="email"
        dir="ltr"
        value={email}
        onChange={(event) => {
          setEmail(event.target.value);
        }}
      />
      <ErrorNote message={join.error ? messageFor(join.error) : null} />
      <Button
        type="submit"
        variant="brand"
        size="lg"
        block
        loading={join.isPending}
        disabled={!ready}
      >
        {t(standalone ? 'احجز مكاني' : 'انضم لقايمة الانتظار')}
      </Button>
      <p className="text-center text-micro text-ink-400">{t('بياناتك خاصة ومش هنشاركها مع حد.')}</p>
    </form>
  );
}
