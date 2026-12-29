import { useTranslation } from '@/lib/i18n/useTranslation';
import { ChevronLeft } from 'lucide-react';
import { useState, type SubmitEvent } from 'react';
import { Navigate } from 'react-router';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Field';
import { Logo } from '@/components/ui/Logo';
import { PageSpinner } from '@/components/ui/Spinner';
import { CURRENCIES, SALARY_DAYS } from '@/features/settings/options';
import { messageFor } from '@/lib/api/client';
import { usePrivatePage } from '@/features/marketing/use-page-meta';
import { AccountPicker } from './AccountPicker';
import { draftError, draftOf, selectedChoices, type Drafts } from './onboarding-accounts';
import { useMe } from './session-hooks';
import { SetupCard } from './SetupCard';
import { useFinishSetup } from './use-finish-setup';

export function OnboardingPage() {
  usePrivatePage('ناصح');
  const me = useMe();
  if (me.isPending) return <PageSpinner />;
  if (me.data?.user.onboarded) return <Navigate to="/" replace />;
  return <OnboardingForm initialName={me.data?.user.name ?? ''} />;
}

const STEPS = [
  {
    title: 'نتعرّف عليك',
    description: 'قولنا نناديك بإيه وبتتعامل بأنهي عملة.',
    note: '',
  },
  {
    title: 'فلوسك فين؟',
    description: 'اختار البنوك والمحافظ اللي معاك واكتب رصيد كل حساب. تقدر تضيف حسابات بعدين.',
    note: 'تقدر تكمل بعدين',
  },
  {
    title: 'مرتبك بينزل إمتى؟',
    description: 'ناصح بيحسب الشهر من يوم مرتبك، عشان «تقدر تصرف كام» يطلع مظبوط.',
    note: 'تقدر تكمل بعدين',
  },
] as const;

function OnboardingForm({ initialName }: { initialName: string }) {
  const { t: tr } = useTranslation();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(initialName);
  const [currency, setCurrency] = useState('EGP');
  const [salaryDay, setSalaryDay] = useState('');
  const [drafts, setDrafts] = useState<Drafts>({});
  const [accountError, setAccountError] = useState<string | null>(null);
  const finish = useFinishSetup();
  const current = STEPS[step] ?? STEPS[0];
  const last = step === STEPS.length - 1;

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const invalid = selectedChoices(drafts)
      .map((choice) => draftError(choice, draftOf(drafts, choice.key)))
      .find(Boolean);
    if (step === 1 && invalid) {
      setAccountError(invalid);
      return;
    }
    if (!last) {
      setStep(step + 1);
      return;
    }
    finish.mutate({ name, currency, salaryDay, drafts });
  };

  return (
    <div className="flex min-h-dvh flex-col gap-7 px-4 pt-4 pb-10 sm:px-8 sm:pt-8">
      <header className="flex items-center justify-between gap-6 sm:py-[22px]">
        <Logo lockup />
        <p className="text-caption-medium text-ink-600">
          {tr('خطوة')} {step + 1}
          {tr('من')} {STEPS.length}
          {current.note && <> · {tr(current.note)}</>}
        </p>
      </header>

      <main>
        <form onSubmit={submit} noValidate>
          <SetupCard
            step={step + 1}
            steps={STEPS.length}
            title={tr(current.title)}
            description={tr(current.description)}
          >
            {step === 0 && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label={tr('اسمك')}
                  name="name"
                  autoComplete="given-name"
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value);
                  }}
                  maxLength={60}
                  autoFocus
                />
                <Select
                  label={tr('العملة الأساسية')}
                  name="currency"
                  value={currency}
                  onChange={(event) => {
                    setCurrency(event.target.value);
                  }}
                  options={CURRENCIES.map(({ value, label }) => ({ value, label: tr(label) }))}
                />
              </div>
            )}

            {step === 1 && (
              <AccountPicker
                drafts={drafts}
                currency={currency}
                onChange={(key, draft) => {
                  setAccountError(null);
                  setDrafts((previous) => ({ ...previous, [key]: draft }));
                }}
              />
            )}

            {step === 2 && (
              <div className="max-w-[340px]">
                <Select
                  label={tr('مرتبك بينزل يوم كام؟')}
                  name="salaryDay"
                  hint={tr('لو دخلك مش ثابت سيبها زي ما هي.')}
                  value={salaryDay}
                  onChange={(event) => {
                    setSalaryDay(event.target.value);
                  }}
                  options={SALARY_DAYS.map(({ value, label }) => ({
                    value,
                    label: value ? tr('يوم') + ' ' + value : tr(label),
                  }))}
                />
              </div>
            )}

            <ErrorNote
              message={
                accountError ? tr(accountError) : finish.error ? messageFor(finish.error) : null
              }
            />

            <div className="flex flex-wrap items-center justify-end gap-3">
              {step > 0 && (
                <Button
                  variant="secondary"
                  size="lg"
                  disabled={finish.isPending}
                  onClick={() => {
                    setAccountError(null);
                    setStep(step - 1);
                  }}
                >
                  {tr('رجوع')}
                </Button>
              )}
              <Button
                type="submit"
                size="lg"
                icon={<ChevronLeft className="ltr:rotate-180" aria-hidden />}
                loading={finish.isPending}
                disabled={name.trim().length < 2}
              >
                {last ? tr('يلا بينا') : tr('التالي')}
              </Button>
            </div>
          </SetupCard>
        </form>
      </main>
    </div>
  );
}
