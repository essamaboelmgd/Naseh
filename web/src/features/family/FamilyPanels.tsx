import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { Link, ReceiptText } from 'lucide-react';
import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link as RouterLink } from 'react-router';
import { ErrorNote } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { currencyLabel, formatSigned } from '@/features/finance/labels';
import { messageFor, type Family } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatAmount, formatPiastres, LOCALE } from '@/lib/format';
import { familyApi } from './family-api';

const colors = ['bg-ink-900', 'bg-[#d92674]', 'bg-[#7438ef]', 'bg-brand-500'];

export function FamilyBudget({ family }: { family: Family }) {
  const { t: tr, locale } = useTranslation();
  const month = new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : LOCALE, {
    month: 'long',
    timeZone: 'Africa/Cairo',
  }).format(new Date());
  const percent = Math.max(0, Math.min(100, family.percent));
  const currency = currencyLabel(family.currency);
  return (
    <section aria-label={tr('ميزانية البيت')} className="rounded-lg bg-hero p-6 text-white sm:px-7">
      <p className="text-body-strong">
        {say(
          `ميزانية البيت · ${month}`,
          `Household budget · ${new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'Africa/Cairo' }).format(new Date())}`,
        )}
      </p>
      <div className="mt-1 flex items-end justify-between gap-4">
        <p className="flex flex-wrap items-baseline gap-2">
          <strong className="text-[40px] leading-tight sm:text-[48px]">
            {formatAmount(family.spent)}
          </strong>
          <span className="text-body-strong">
            {tr('من')} {formatPiastres(family.budget, currency)}
          </span>
        </p>
        <div
          className="hidden shrink-0 items-center -space-x-2 space-x-reverse sm:flex"
          aria-hidden
        >
          {family.members.slice(0, 5).map((member, index) => (
            <span
              key={member.id}
              className={cn(
                'grid size-10 place-items-center rounded-full border-2 border-white text-h3 text-white',
                colors[index % colors.length],
              )}
            >
              {Array.from(member.name.trim())[0] ?? 'ع'}
            </span>
          ))}
        </div>
      </div>
      <div
        role="progressbar"
        aria-label={tr('نسبة الميزانية المستخدمة')}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-3 h-3 overflow-hidden rounded-pill bg-white/30"
      >
        <div className="h-full rounded-pill bg-white" style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-3 text-body">
        {family.remaining < 0
          ? say(
              `تجاوزت الميزانية بـ ${formatPiastres(Math.abs(family.remaining), currency)}`,
              `Over budget by ${formatPiastres(Math.abs(family.remaining), currency)}`,
            )
          : say(
              `فاضل ${formatPiastres(family.remaining, currency)}`,
              `${formatPiastres(family.remaining, currency)} left`,
            )}
        <span className="opacity-90"> · {tr('من المصاريف اللي اتشاركت')}</span>
      </p>
    </section>
  );
}

export function FamilyMembers({ family }: { family: Family }) {
  const { t: tr } = useTranslation();
  const members = [...family.members].sort((a, b) => Number(b.owner) - Number(a.owner));
  return (
    <section aria-label={tr('أعضاء العيلة')} className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {members.map((member, index) => (
        <Card key={member.id} className="min-w-0 p-5">
          <div className="flex items-center gap-3">
            <span
              aria-hidden
              className={cn(
                'grid size-14 shrink-0 place-items-center rounded-full text-h2 text-white',
                colors[index % colors.length],
              )}
            >
              {Array.from(member.name.trim())[0] ?? 'ع'}
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-h3">
                {member.name}
                {member.isMe ? ` (${tr('إنت')})` : ''}
              </h3>
              <p className="text-caption text-ink-600">
                {tr(member.owner ? 'مدير العيلة' : 'عضو')}
              </p>
            </div>
            <Badge tone={member.shareSpending ? 'brand' : 'neutral'}>
              {tr(member.shareSpending ? 'بيشارك' : 'مش بيشارك')}
            </Badge>
          </div>
          <p className="mt-4 text-body-strong">
            {member.shareSpending
              ? formatPiastres(member.spent, currencyLabel(family.currency))
              : tr('المصاريف مخفية')}
          </p>
          <p className="mt-1 text-caption text-ink-600">
            {tr(member.shareSpending ? 'المصروف الشهر ده' : 'المشاركة مقفولة')}
          </p>
          {member.shareSpending && (
            <div
              className="mt-2 h-2 overflow-hidden rounded-pill bg-bg-soft"
              role="progressbar"
              aria-label={tr('نسبة من المصاريف المشتركة')}
              aria-valuenow={member.sharePercent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-pill bg-brand-500"
                style={{ width: `${member.sharePercent}%` }}
              />
            </div>
          )}
        </Card>
      ))}
    </section>
  );
}

export function FamilyRecent({ family }: { family: Family }) {
  const { t: tr, dates } = useTranslation();
  const members = new Map(
    family.members.filter((member) => member.shareSpending).map((member) => [member.id, member]),
  );
  const recent = family.recent.filter((entry) => members.has(entry.memberId));
  return (
    <Card className="min-w-0 p-5">
      <h2 className="mb-2 text-h3">{tr('آخر مصاريف البيت')}</h2>
      {recent.length === 0 ? (
        <p className="py-4 text-body text-ink-600">{tr('لسه مفيش مصاريف مشتركة.')}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {recent.map((entry, index) => {
            const refund = entry.type === 'REFUND';
            return (
              <li key={entry.id} className="flex items-center gap-3">
                <span
                  className={cn(
                    'grid size-10 shrink-0 place-items-center rounded-field',
                    index % 3 === 0
                      ? 'bg-[#fbe4ef] text-[#d92674]'
                      : index % 3 === 1
                        ? 'bg-info-50 text-info-500'
                        : 'bg-danger-50 text-danger-600',
                  )}
                >
                  <ReceiptText className="size-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-body-strong">
                    {entry.title ?? (refund ? tr('استرجاع') : tr('مصروف'))} ·{' '}
                    {members.get(entry.memberId)?.name}
                  </p>
                  <p className="text-caption text-ink-600">
                    {refund ? tr('استرجاع') : tr('مصروف')} · {dates.relativeDay(entry.occurredAt)}
                  </p>
                </div>
                <span className="shrink-0 text-body-strong">
                  <bdi dir="ltr">{formatSigned(refund ? entry.amount : -entry.amount)}</bdi>{' '}
                  {currencyLabel(family.currency)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

export function FamilyInvite({ family }: { family: Family }) {
  const { t: tr, dates } = useTranslation();
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: ['family'] });
  const invite = useMutation({ mutationFn: familyApi.invite, onSuccess: refresh });
  const cancel = useMutation({
    mutationFn: familyApi.cancelInvite,
    onSuccess: () => {
      void refresh();
      setConfirming(false);
      invite.reset();
    },
  });
  const [confirming, setConfirming] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    if (!invite.data) return;
    try {
      await navigator.clipboard.writeText(invite.data.code);
      setCopied(true);
    } catch {
      input.current?.focus();
      input.current?.select();
    }
  };
  const full = family.memberLimit !== null && family.members.length >= family.memberLimit;
  return (
    <section id="family-invite" className="flex flex-col gap-3 rounded-lg bg-warning-50 p-5">
      <h2 className="flex items-center gap-2 text-h3">
        <Link className="size-5" aria-hidden />
        {tr('ادعي حد لبيتك')}
      </h2>
      <p className="text-body">
        {tr('كود الدعوة صالح 24 ساعة ولمرة واحدة. مشاركة المصاريف اختيارية لكل عضو.')}
      </p>
      {family.inviteExpiresAt && (
        <p className="text-caption text-ink-600">
          {say(
            `الدعوة الحالية صالحة لحد ${dates.date(family.inviteExpiresAt)}، ${dates.time(family.inviteExpiresAt)}`,
            `Current invitation works until ${dates.date(family.inviteExpiresAt)}, ${dates.time(family.inviteExpiresAt)}`,
          )}
        </p>
      )}
      {invite.data && (
        <>
          <input
            ref={input}
            aria-label={tr('كود الدعوة')}
            readOnly
            dir="ltr"
            value={invite.data.code}
            className="w-full rounded-field bg-bg-surface p-3 text-caption"
          />
          <p className="text-caption text-ink-600">
            {say(
              `ينتهي في ${dates.relativeDay(invite.data.expiresAt)}`,
              `Expires ${dates.relativeDay(invite.data.expiresAt)}`,
            )}
          </p>
        </>
      )}
      {invite.error && <ErrorNote message={messageFor(invite.error)} />}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          loading={invite.isPending}
          disabled={full}
          onClick={() => {
            setCopied(false);
            invite.mutate();
          }}
        >
          {tr(invite.data ? 'اعمل كود جديد' : 'اعمل كود دعوة')}
        </Button>
        {invite.data && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              void copy();
            }}
          >
            {tr(copied ? 'اتنسخ' : 'انسخ الكود')}
          </Button>
        )}
        {family.inviteExpiresAt && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              cancel.reset();
              setConfirming(true);
            }}
          >
            {tr('إلغاء الدعوة')}
          </Button>
        )}
      </div>
      {full &&
        (family.memberLimit !== null && family.memberLimit <= 1 ? (
          <p className="text-caption text-ink-600">
            {tr('الدعوات محتاجة خطة العيلة.')}{' '}
            <RouterLink className="text-brand-600 underline" to="/subscription">
              {tr('شوف الباقات')}
            </RouterLink>
          </p>
        ) : (
          <p className="text-caption text-ink-600">{tr('وصلت للحد الأقصى للأعضاء.')}</p>
        ))}
      {invite.data && (
        <p className="text-caption text-ink-600">{tr('الكود الجديد بيلغي أي كود دعوة سابق.')}</p>
      )}
      {confirming && (
        <ConfirmDialog
          title={tr('إلغاء الدعوة')}
          confirmLabel={tr('إلغاء الدعوة')}
          busy={cancel.isPending}
          error={cancel.error}
          onClose={() => setConfirming(false)}
          onConfirm={() => cancel.mutate()}
        >
          {tr('الكود اللي اتبعت هيبطل يشتغل.')}
        </ConfirmDialog>
      )}
    </section>
  );
}
