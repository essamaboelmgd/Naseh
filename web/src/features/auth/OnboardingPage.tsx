import { useMutation } from '@tanstack/react-query';
import { useState, type SubmitEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Field';
import { Logo } from '@/components/ui/Logo';
import { PageSpinner } from '@/components/ui/Spinner';
import { messageFor, postMeOnboarding, unwrap } from '@/lib/api/client';
import { CURRENCIES, SALARY_DAYS } from '@/features/settings/options';
import { useMe, useSetMe } from './session-hooks';

export function OnboardingPage() {
  const me = useMe();
  if (me.isPending) return <PageSpinner />;
  if (me.data?.user.onboarded) return <Navigate to="/" replace />;
  return <OnboardingForm initialName={me.data?.user.name ?? ''} />;
}

function OnboardingForm({ initialName }: { initialName: string }) {
  const [name, setName] = useState(initialName);
  const [currency, setCurrency] = useState('EGP');
  const [salaryDay, setSalaryDay] = useState('');
  const setMe = useSetMe();
  const navigate = useNavigate();

  const save = useMutation({
    mutationFn: () =>
      unwrap(
        postMeOnboarding({
          body: {
            name: name.trim(),
            currency: currency as 'EGP',
            salaryDay: salaryDay ? Number(salaryDay) : null,
          },
        }),
      ),
    onSuccess: async (data) => {
      setMe(data);
      await navigate('/', { replace: true });
    },
  });

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    save.mutate();
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col gap-10 px-5 py-8">
      <Logo />
      <div className="flex flex-col gap-2">
        <p className="text-caption-medium text-brand-600">خطوة واحدة وخلاص</p>
        <h1 className="text-h1">نتعرّف عليك</h1>
        <p className="text-body text-ink-600">
          ناصح بيحسب الشهر من يوم مرتبك، عشان «تقدر تصرف كام» يطلع مظبوط.
        </p>
      </div>
      <form onSubmit={submit} className="flex flex-col gap-5">
        <Input
          label="اسمك"
          name="name"
          autoComplete="given-name"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
          }}
          required
          minLength={2}
          maxLength={60}
          autoFocus
        />
        <Select
          label="العملة الأساسية"
          name="currency"
          value={currency}
          onChange={(event) => {
            setCurrency(event.target.value);
          }}
          options={CURRENCIES}
        />
        <Select
          label="مرتبك بينزل يوم كام؟"
          name="salaryDay"
          hint="لو دخلك مش ثابت سيبها زي ما هي."
          value={salaryDay}
          onChange={(event) => {
            setSalaryDay(event.target.value);
          }}
          options={SALARY_DAYS}
        />
        <ErrorNote message={save.error ? messageFor(save.error) : null} />
        <Button
          type="submit"
          size="lg"
          block
          loading={save.isPending}
          disabled={name.trim().length < 2}
        >
          يلا بينا
        </Button>
      </form>
    </div>
  );
}
