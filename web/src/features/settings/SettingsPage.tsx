import { useMutation } from '@tanstack/react-query';
import { useState, type SubmitEvent } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Input, Select } from '@/components/ui/Field';
import { PageSpinner } from '@/components/ui/Spinner';
import { useMe, useSetMe, useSignOut } from '@/features/auth/session-hooks';
import { messageFor, patchMe, unwrap, type User } from '@/lib/api/client';
import { formatPhone } from '@/lib/format';
import { CURRENCIES, SALARY_DAYS } from './options';

export function SettingsPage() {
  const me = useMe();
  const signOut = useSignOut();
  const [leaving, setLeaving] = useState(false);
  if (!me.data) return <PageSpinner />;

  return (
    <>
      <PageHeader title="الإعدادات" />
      <div className="grid max-w-2xl gap-6">
        <ProfileForm user={me.data.user} />
        <Card className="flex flex-col gap-4 p-6">
          <CardHeader
            title="الأجهزة"
            description="لو نسيت حسابك مفتوح على جهاز تاني، اقفله من هنا."
          />
          <Button
            variant="danger"
            className="self-start"
            loading={leaving}
            onClick={() => {
              setLeaving(true);
              void signOut(true);
            }}
          >
            اخرج من كل الأجهزة
          </Button>
        </Card>
      </div>
    </>
  );
}

function ProfileForm({ user }: { user: User }) {
  const [name, setName] = useState(user.name ?? '');
  const [currency, setCurrency] = useState(user.currency);
  const [salaryDay, setSalaryDay] = useState(user.salaryDay ? String(user.salaryDay) : '');
  const setMe = useSetMe();

  const save = useMutation({
    mutationFn: () =>
      unwrap(
        patchMe({
          body: {
            name: name.trim(),
            currency: currency as 'EGP',
            salaryDay: salaryDay ? Number(salaryDay) : null,
          },
        }),
      ),
    onSuccess: setMe,
  });

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    save.mutate();
  };

  return (
    <Card className="p-6">
      <form onSubmit={submit} className="flex flex-col gap-5">
        <CardHeader
          title="بياناتك"
          description={user.phone ? formatPhone(user.phone) : (user.email ?? undefined)}
        />
        <Input
          label="الاسم"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
          }}
          minLength={2}
          required
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <Select
            label="العملة"
            value={currency}
            onChange={(event) => {
              setCurrency(event.target.value);
            }}
            options={CURRENCIES}
          />
          <Select
            label="يوم المرتب"
            value={salaryDay}
            onChange={(event) => {
              setSalaryDay(event.target.value);
            }}
            options={SALARY_DAYS}
          />
        </div>
        <ErrorNote message={save.error ? messageFor(save.error) : null} />
        <div className="flex items-center gap-3">
          <Button type="submit" loading={save.isPending}>
            احفظ
          </Button>
          {save.isSuccess && (
            <span role="status" className="text-caption-medium text-brand-600">
              اتحفظ
            </span>
          )}
        </div>
      </form>
    </Card>
  );
}
