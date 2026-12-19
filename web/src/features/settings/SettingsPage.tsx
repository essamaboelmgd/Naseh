import { useMutation } from '@tanstack/react-query';
import {
  Bell,
  Crown,
  Download,
  Globe,
  Lock,
  MessageSquare,
  Tag,
  User as UserIcon,
  type LucideIcon,
} from 'lucide-react';
import { useState, type ReactNode, type SubmitEvent } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { ErrorNote } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/button-style';
import { Card, CardHeader } from '@/components/ui/Card';
import { Input, Select } from '@/components/ui/Field';
import { PageSpinner } from '@/components/ui/Spinner';
import { useMe, useSetMe, useSignOut } from '@/features/auth/session-hooks';
import { messageFor, patchMe, unwrap, type User } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatPhone } from '@/lib/format';
import { PLAN_NAMES } from '@/features/subscription/plan-copy';
import { CURRENCIES, SALARY_DAYS } from './options';
import { PushSettings } from '@/features/push/PushSettings';

const SECTIONS = [
  { id: 'account', label: 'الحساب', icon: UserIcon },
  { id: 'security', label: 'الأمان', icon: Lock },
  { to: '/capture', label: 'التسجيل التلقائي', icon: MessageSquare },
  { to: '/accounts', label: 'الحسابات والفئات', icon: Tag },
  { to: '/notifications', label: 'الإشعارات', icon: Bell },
  { to: '/subscription', label: 'الاشتراك', icon: Crown },
  { id: 'data', label: 'بياناتك', icon: Download },
] as const;

const memberSince = (iso: string) =>
  `عضو من ${new Intl.DateTimeFormat('ar-EG-u-nu-latn', { month: 'long', year: 'numeric' }).format(new Date(iso))}`;

function SectionNav() {
  const [active, setActive] = useState<string>('account');
  const row = 'flex h-11 items-center gap-3 rounded-sm px-3.5 text-body transition-colors';
  return (
    <Card className="hidden flex-col gap-1 p-3 lg:flex lg:w-[280px] lg:shrink-0">
      {SECTIONS.map((section) => {
        const Icon = section.icon;
        if ('to' in section) {
          return (
            <Link
              key={section.to}
              to={section.to}
              className={cn(row, 'text-ink-600 hover:bg-bg-soft')}
            >
              <Icon className="size-[18px]" aria-hidden />
              {section.label}
            </Link>
          );
        }
        return (
          <a
            key={section.id}
            href={`#${section.id}`}
            onClick={() => {
              setActive(section.id);
            }}
            className={cn(
              row,
              active === section.id
                ? 'bg-bg-soft text-body-strong'
                : 'text-ink-600 hover:bg-bg-soft',
            )}
          >
            <Icon className="size-[18px]" aria-hidden />
            {section.label}
          </a>
        );
      })}
    </Card>
  );
}

function SettingRow({
  icon: Icon,
  title,
  note,
  children,
}: {
  icon: LucideIcon;
  title: string;
  note: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-sm bg-bg-soft">
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="flex min-w-[160px] flex-1 flex-col">
        <span className="text-body-strong">{title}</span>
        <span className="text-caption text-ink-600">{note}</span>
      </span>
      {children}
    </div>
  );
}

export function SettingsPage() {
  const me = useMe();
  const signOut = useSignOut();
  const [leaving, setLeaving] = useState(false);
  if (!me.data) return <PageSpinner />;

  return (
    <>
      <PageHeader title="الإعدادات" />
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        <SectionNav />
        <div className="flex min-w-0 flex-1 flex-col gap-5">
          <ProfileForm user={me.data.user} planCode={me.data.subscription.planCode} />
          <Card id="security" className="flex scroll-mt-6 flex-col gap-5 p-6">
            <CardHeader title="الأمان" />
            <SettingRow
              icon={Globe}
              title="الأجهزة المتصلة"
              note="لو نسيت حسابك مفتوح على جهاز تاني، اقفله من هنا."
            >
              <Button
                variant="danger"
                loading={leaving}
                onClick={() => {
                  setLeaving(true);
                  void signOut(true);
                }}
              >
                اخرج من كل الأجهزة
              </Button>
            </SettingRow>
          </Card>
          <PushSettings />
          <Card id="data" className="flex scroll-mt-6 flex-col gap-5 p-6">
            <CardHeader title="بياناتك" />
            <SettingRow icon={Download} title="صدّر بياناتك" note="فيه كل عملياتك CSV أو Excel">
              <Link to="/export" className={buttonClass({ variant: 'secondary' })}>
                تصدير
                <Download className="size-[18px]" aria-hidden />
              </Link>
            </SettingRow>
          </Card>
        </div>
      </div>
    </>
  );
}

function ProfileForm({ user, planCode }: { user: User; planCode: string }) {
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
    <Card id="account" className="scroll-mt-6 p-6">
      <form onSubmit={submit} className="flex flex-col gap-5">
        <div className="flex items-center gap-4">
          <span
            aria-hidden
            className="grid size-14 shrink-0 place-items-center rounded-full bg-brand-500 text-[22px] font-bold text-white"
          >
            {(user.name ?? '?').trim().charAt(0)}
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <h2 className="truncate text-h2">{user.name}</h2>
            <p className="text-caption text-ink-600">
              {memberSince(user.createdAt)}
              {' · '}
              <bdi dir="ltr">{user.phone ? formatPhone(user.phone) : user.email}</bdi>
            </p>
          </div>
          {planCode !== 'FREE' && (
            <Badge tone="warning">
              <Crown className="size-3.5" aria-hidden />
              {PLAN_NAMES[planCode as keyof typeof PLAN_NAMES]}
            </Badge>
          )}
        </div>
        <div className="grid gap-5 md:grid-cols-3">
          <Input
            label="الاسم"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
            }}
            minLength={2}
            required
          />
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
