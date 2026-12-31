import { useMutation } from '@tanstack/react-query';
import {
  Bell,
  Crown,
  Download,
  Globe,
  Languages,
  Lock,
  MessageSquare,
  Palette,
  Shapes,
  Tag,
  User as UserIcon,
} from 'lucide-react';
import { useEffect, useState, type SubmitEvent } from 'react';
import { Link } from 'react-router';
import { ErrorNote, PageError } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Input, Select } from '@/components/ui/Field';
import { Segmented } from '@/components/ui/Segmented';
import { PageSpinner } from '@/components/ui/Spinner';
import { Toggle } from '@/components/ui/Toggle';
import { useMe, useSetMe, useSignOut } from '@/features/auth/session-hooks';
import { PushSettings } from '@/features/push/PushSettings';
import { messageFor, patchMe, unwrap, type User } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { translate } from '@/lib/i18n/translations';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { DataSettings } from './DataSettings';
import { AuthenticationSettings } from './AuthenticationSettings';
import { IdentitySettings } from './IdentitySettings';
import { SettingRow } from './SettingRow';
import { setBalancesHidden, setLocalTheme, useBalancesHidden, useLocalTheme } from './preferences';
import { settingsCopy } from './settings-copy';
import { savePreferences, type Locale, type Theme } from './settings-api';
import { CURRENCIES, SALARY_DAYS } from './options';

type Copy = ReturnType<typeof settingsCopy>;

export function SettingsPage() {
  const me = useMe();
  const signOut = useSignOut();
  const localTheme = useLocalTheme();
  const hidden = useBalancesHidden();
  const setMe = useSetMe();
  const [leaving, setLeaving] = useState(false);
  const locale: Locale = me.data?.user.locale === 'en' ? 'en' : 'ar';
  const copy = settingsCopy(locale);
  const user = me.data?.user;
  const userId = user?.id;
  const theme = user?.theme ?? localTheme;
  const preferences = useMutation({
    mutationFn: (body: Parameters<typeof savePreferences>[0]) => savePreferences(body),
    onSuccess: (result, changes) => {
      if (changes.theme) setLocalTheme(changes.theme);
      setMe(result);
    },
  });

  useEffect(() => {
    if (!userId || !window.location.hash) return;
    const target = document.getElementById(window.location.hash.slice(1));
    target?.scrollIntoView();
  }, [userId]);

  if (me.isPending) return <PageSpinner />;
  if (!me.data || !user) return <PageError message={copy.loadError} />;

  return (
    <div lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'}>
      <h2 className="sr-only">{copy.title}</h2>
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        <SectionNav copy={copy} />
        <div className="order-1 flex min-w-0 flex-1 flex-col gap-5">
          <ProfileForm
            user={user}
            planCode={me.data.subscription.planCode}
            planName={
              locale === 'en' ? me.data.subscription.planNameEn : me.data.subscription.planName
            }
            copy={copy}
          />
          <Card id="security" className="scroll-mt-6 px-6 py-3">
            <CardHeader title={copy.security} />
            <AuthenticationSettings />
            <IdentitySettings />
            <SettingRow icon={Lock} title={copy.hide} note={copy.hideNote}>
              <Toggle label={copy.hide} checked={hidden} onChange={setBalancesHidden} />
            </SettingRow>
            <SettingRow icon={Globe} title={copy.devices} note={copy.devicesNote}>
              <Button
                size="sm"
                variant="secondary"
                loading={leaving}
                onClick={() => {
                  setLeaving(true);
                  void signOut(true).catch(() => undefined);
                }}
              >
                {copy.signOut}
              </Button>
            </SettingRow>
          </Card>
          <Card id="appearance" className="flex scroll-mt-6 flex-col gap-4 p-6">
            <CardHeader title={copy.appearance} />
            <SettingRow icon={Languages} title={copy.language} note="">
              <Segmented
                label={copy.language}
                value={locale}
                options={[
                  { value: 'ar', label: translate(locale, 'العربية') },
                  { value: 'en', label: 'English' },
                ]}
                onChange={(value) => preferences.mutate({ locale: value })}
              />
            </SettingRow>
            <SettingRow icon={Palette} title={copy.theme} note="">
              <Segmented<Theme>
                label={copy.theme}
                value={theme}
                options={[
                  { value: 'light', label: copy.light },
                  { value: 'dark', label: copy.dark },
                  { value: 'system', label: copy.system },
                ]}
                onChange={(value) => preferences.mutate({ theme: value })}
              />
            </SettingRow>
            <ErrorNote message={preferences.error ? messageFor(preferences.error) : null} />
          </Card>
          <PushSettings locale={locale} />
          <DataSettings copy={copy} exportAvailable={me.data.subscription.limits.exports} />
        </div>
      </div>
    </div>
  );
}

function SectionNav({ copy }: { copy: Copy }) {
  const { t: tr } = useTranslation();
  const sections = [
    { href: '#account', label: copy.account, icon: UserIcon },
    { href: '#security', label: copy.security, icon: Lock },
    { href: '#appearance', label: copy.appearance, icon: Palette },
    { to: '/capture', label: copy.capture, icon: MessageSquare },
    { to: '/accounts', label: copy.accounts, icon: Tag },
    { to: '/categories', label: tr('إدارة الفئات'), icon: Shapes },
    { to: '/notifications', label: copy.notifications, icon: Bell },
    { to: '/subscription', label: copy.subscription, icon: Crown },
    { href: '#data', label: copy.data, icon: Download },
  ];
  const [active, setActive] = useState(() => window.location.hash || '#account');
  const row =
    'flex min-h-11 items-center gap-2.5 rounded-sm px-3 text-body text-ink-600 hover:bg-bg-soft';
  return (
    <nav
      data-tour="settings"
      aria-label={copy.title}
      className="order-0 flex flex-wrap gap-1 rounded-md border border-line-default bg-bg-surface p-3 lg:order-2 lg:w-[260px] lg:shrink-0 lg:flex-col"
    >
      {sections.map((section) => {
        const Icon = section.icon;
        const content = (
          <>
            <Icon className="size-[18px] shrink-0" aria-hidden />
            {section.label}
          </>
        );
        if (section.to)
          return (
            <Link key={section.to} to={section.to} className={row}>
              {content}
            </Link>
          );
        return (
          <a
            key={section.href}
            href={section.href}
            aria-current={active === section.href ? 'location' : undefined}
            onClick={() => setActive(section.href ?? '#account')}
            className={cn(
              row,
              active === section.href && 'bg-bg-soft text-body-strong text-ink-900',
            )}
          >
            {content}
          </a>
        );
      })}
    </nav>
  );
}

function ProfileForm({
  user,
  planCode,
  planName,
  copy,
}: {
  user: User;
  planCode: string;
  planName: string;
  copy: Copy;
}) {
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
  const unsaved =
    name.trim() !== (user.name ?? '') ||
    currency !== user.currency ||
    salaryDay !== (user.salaryDay ? String(user.salaryDay) : '');
  const memberSince = new Intl.DateTimeFormat(
    copy.title === 'Settings' ? 'en-GB' : 'ar-EG-u-nu-latn',
    {
      month: 'long',
      year: 'numeric',
    },
  ).format(new Date(user.createdAt));
  const currencyNames: Record<string, string> = {
    EGP: 'Egyptian pound',
    USD: 'US dollar',
    SAR: 'Saudi riyal',
    AED: 'UAE dirham',
    KWD: 'Kuwaiti dinar',
    EUR: 'Euro',
  };
  return (
    <Card id="account" className="scroll-mt-6 p-6">
      <form onSubmit={submit} data-unsaved={unsaved || undefined} className="flex flex-col gap-5">
        <div className="flex items-center gap-4">
          <span
            aria-hidden
            className="grid size-14 shrink-0 place-items-center rounded-full bg-brand-500 text-[22px] font-bold text-white"
          >
            {(user.name ?? '?').trim().charAt(0)}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-h2">{user.name}</h2>
            <p className="text-caption text-ink-600">
              {copy.member} {memberSince}
            </p>
          </div>
          {planCode !== 'FREE' && (
            <Badge tone="warning">
              <Crown aria-hidden />
              {planName}
            </Badge>
          )}
        </div>
        <div className="grid gap-5 md:grid-cols-3">
          <Input
            label={copy.name}
            value={name}
            onChange={(event) => setName(event.target.value)}
            minLength={2}
            required
          />
          <Select
            label={copy.salary}
            value={salaryDay}
            onChange={(event) => setSalaryDay(event.target.value)}
            options={SALARY_DAYS.map(({ value }) => ({
              value,
              label: value ? `${copy.day} ${value}` : copy.irregular,
            }))}
          />
          <Select
            label={copy.currency}
            value={currency}
            onChange={(event) => setCurrency(event.target.value)}
            options={CURRENCIES.map(({ value, label }) => ({
              value,
              label: copy.title === 'Settings' ? (currencyNames[value] ?? value) : label,
            }))}
          />
        </div>
        <ErrorNote message={save.error ? messageFor(save.error) : null} />
        <div className="flex items-center gap-3">
          <Button type="submit" loading={save.isPending}>
            {copy.save}
          </Button>
          {save.isSuccess && (
            <span role="status" className="text-caption-medium text-brand-600">
              {copy.saved}
            </span>
          )}
        </div>
      </form>
    </Card>
  );
}
