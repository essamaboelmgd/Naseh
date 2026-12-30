import { LogOut } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useMe, useSignOut } from '@/features/auth/session-hooks';
import { cn } from '@/lib/cn';
import { formatPhone } from '@/lib/format';
import { useTranslation } from '@/lib/i18n/useTranslation';

/** Who is signed in, with sign-out beside the name. `compact` stacks both for the narrow rail. */
export function AccountCard({ compact = false }: { compact?: boolean }) {
  const { t, locale } = useTranslation();
  const me = useMe();
  const signOut = useSignOut();
  const [leaving, setLeaving] = useState(false);
  const user = me.data?.user;
  const name = user?.name ?? t('أهلاً');
  const contact = user?.phone ? formatPhone(user.phone) : (user?.email ?? '');
  const plan = me.data?.subscription
    ? locale === 'en'
      ? me.data.subscription.planNameEn
      : me.data.subscription.planName
    : '';

  return (
    <div className={cn('flex items-center gap-1 rounded-sm', compact ? 'flex-col' : 'bg-bg-soft')}>
      <Link
        to="/settings"
        aria-label={compact ? name : undefined}
        title={compact ? name : undefined}
        className={cn(
          'flex min-w-0 items-center gap-3 rounded-sm hover:bg-brand-50',
          compact ? 'min-h-11 px-1' : 'min-h-14 flex-1 px-3 py-2',
        )}
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-500 text-white">
          {user?.name?.trim().charAt(0) || 'ن'}
        </span>
        {!compact && (
          <span className="min-w-0 flex-1">
            <span className="block truncate text-body-strong">{name}</span>
            <span className="flex gap-1.5 text-micro text-ink-600">
              <bdi dir="ltr" className="truncate">
                {contact}
              </bdi>
              {contact && plan && <span aria-hidden>·</span>}
              <span className="shrink-0">{plan}</span>
            </span>
          </span>
        )}
      </Link>
      <button
        type="button"
        aria-label={t('خروج')}
        title={t('خروج')}
        disabled={leaving}
        onClick={() => {
          setLeaving(true);
          void signOut().finally(() => setLeaving(false));
        }}
        className={cn(
          'grid size-11 shrink-0 place-items-center rounded-sm text-danger-600 hover:bg-danger-50 disabled:opacity-50',
          !compact && 'me-1.5',
        )}
      >
        <LogOut className="size-5 rtl:-scale-x-100" aria-hidden />
      </button>
    </div>
  );
}
