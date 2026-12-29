import { useState, type SubmitEvent } from 'react';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Field';
import { currentCampaign } from '@/features/marketing/campaign';
import { trackWaitlistJoin } from '@/features/marketing/pixels';
import { messageFor } from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { GOVERNORATES, type Governorate } from './governorates';
import { useJoinWaitlist } from './hooks';
import { isEgyptianMobile, isEmail } from '@/lib/contact-validation';
import { WaitlistJoined } from './WaitlistJoined';

const MIN_NAME_LENGTH = 2;

interface Fields {
  name: string;
  phone: string;
  email: string;
  governorate: Governorate | '';
}

const EMPTY: Fields = { name: '', phone: '', email: '', governorate: '' };

function errorsIn({ name, phone, email, governorate }: Fields) {
  return {
    name: name.trim().length < MIN_NAME_LENGTH ? 'اكتب اسمك.' : undefined,
    phone: isEgyptianMobile(phone)
      ? undefined
      : 'اكتب رقم موبايل مصري صحيح: 11 رقم يبدأ بـ 010 أو 011 أو 012 أو 015.',
    email: isEmail(email) ? undefined : 'اكتب إيميل صحيح، زي name@gmail.com.',
    governorate: governorate ? undefined : 'اختار محافظتك.',
  };
}

export function WaitlistForm() {
  const { t } = useTranslation();
  const join = useJoinWaitlist();
  const [fields, setFields] = useState(EMPTY);
  const [checked, setChecked] = useState(false);
  const [website, setWebsite] = useState('');

  if (join.data) return <WaitlistJoined result={join.data} />;

  const errors = errorsIn(fields);
  const shown = (key: keyof Fields) => {
    const message = checked ? errors[key] : undefined;
    return message ? t(message) : undefined;
  };
  const set = (key: keyof Fields) => (event: { target: { value: string } }) => {
    const { value } = event.target;
    setFields((current) => ({ ...current, [key]: value }));
  };

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setChecked(true);
    const form = event.currentTarget;
    const firstWrong = (['name', 'phone', 'email', 'governorate'] as const).find(
      (key) => errors[key],
    );
    if (firstWrong || !fields.governorate) {
      form.querySelector<HTMLElement>(`[name="${firstWrong ?? 'governorate'}"]`)?.focus();
      return;
    }
    join.mutate(
      {
        name: fields.name.trim(),
        phone: fields.phone.trim(),
        email: fields.email.trim(),
        governorate: fields.governorate,
        source: 'web',
        ...currentCampaign(),
        ...(website ? { website } : {}),
      },
      {
        onSuccess: (result) => {
          if (!result.alreadyJoined) trackWaitlistJoin();
        },
      },
    );
  };

  return (
    <form onSubmit={submit} className="relative flex flex-col gap-4" noValidate>
      <Input
        label={t('الاسم')}
        name="name"
        autoComplete="name"
        maxLength={80}
        value={fields.name}
        onChange={set('name')}
        error={shown('name')}
        required
      />
      <Input
        label={t('رقم الموبايل')}
        name="phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        placeholder="010 1234 5678"
        dir="ltr"
        value={fields.phone}
        onChange={set('phone')}
        error={shown('phone')}
        required
      />
      <Input
        label={t('الإيميل')}
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder="name@gmail.com"
        maxLength={254}
        dir="ltr"
        value={fields.email}
        onChange={set('email')}
        error={shown('email')}
        required
      />
      <Select
        label={t('المحافظة')}
        name="governorate"
        autoComplete="address-level1"
        value={fields.governorate}
        onChange={set('governorate')}
        error={shown('governorate')}
        required
        options={[
          { value: '', label: t('اختار محافظتك') },
          ...Object.entries(GOVERNORATES).map(([value, label]) => ({ value, label: t(label) })),
        ]}
      />
      {/* People never see this field; bots that fill every field are refused by the server. */}
      <div aria-hidden className="absolute h-px w-px overflow-hidden opacity-0">
        <label>
          Website
          <input
            name="website"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(event) => setWebsite(event.target.value)}
          />
        </label>
      </div>
      <ErrorNote message={join.error ? t(messageFor(join.error)) : null} />
      <Button type="submit" variant="brand" size="lg" block loading={join.isPending}>
        {t('احجز مكاني')}
      </Button>
      <p className="text-center text-micro text-ink-600">
        {t('هنستخدم بياناتك عشان نبلغك بالافتتاح وعرضك بس.')}{' '}
        <a href="/privacy/" className="text-brand-600 hover:underline">
          {t('سياسة الخصوصية')}
        </a>
      </p>
    </form>
  );
}
