import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { Clock, FileDown, Send } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/button-style';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { formatSigned } from '@/features/finance/labels';
import { Money } from '@/features/finance/Money';
import { daysWord } from '@/features/recurring/recurring-labels';
import { balanceEffect } from '@/features/people/statement';
import { messageFor, type Debt, type Person, type PersonStatement } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatAmount, formatPhone } from '@/lib/format';
import type { Locale } from '@/lib/i18n/translations';
import { PayOldestDialog } from './PayOldestDialog';
import { PersonAvatar } from './PersonAvatar';
import { useDebts, usePersonStatement } from './hooks';

type Block = PersonStatement['currencies'][number];

const DAY_MS = 86_400_000;

/** «0101 *** 2290»: enough of the number to recognise it. */
function maskedPhone(phone: string | null) {
  if (!phone) return null;
  const local = formatPhone(phone).replace(/\s/g, '');
  return `${local.slice(0, 4)} *** ${local.slice(-4)}`;
}

function whatsAppLink(person: Person, currencyName: (code: string) => string) {
  if (!person.phone || person.balance.net <= 0) return null;
  const first = person.name.trim().split(/\s+/)[0] ?? person.name;
  const text = say(
    `أهلًا ${first}، فكّرك بـ ${formatAmount(person.balance.net)} ${currencyName(person.balance.currency)} اللي ليا عندك. شكرًا!`,
    `Hi ${first}, a reminder about the ${formatAmount(person.balance.net)} ${currencyName(person.balance.currency)} you owe me. Thank you.`,
  );
  return `https://wa.me/${person.phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
}

function Tile({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col items-start gap-1 rounded-[16px] bg-bg-soft p-4">
      <p className="text-caption-medium text-ink-600">{label}</p>
      {children}
    </div>
  );
}

function Tiles({ person, block }: { person: Person; block: Block }) {
  const { t: tr } = useTranslation();
  const { net } = person.balance;
  const first = person.name.trim().split(/\s+/)[0] ?? person.name;
  const asked = block.totals.lent > 0 || block.totals.borrowed === 0;
  const total = asked ? block.totals.lent : block.totals.borrowed;
  const back = asked ? block.totals.receivedBack : block.totals.paidBack;
  const currency = block.currency;
  return (
    <div className="grid grid-cols-3 gap-4">
      <Tile
        label={
          net === 0
            ? tr('الصافي')
            : net > 0
              ? `${tr('الصافي:')} ${first} ${tr('عليه')}`
              : tr('الصافي: إنت عليك')
        }
      >
        <Money
          value={Math.abs(net)}
          currency={currency}
          size="l"
          className={cn('gap-1.5', net > 0 && 'text-brand-600', net < 0 && 'text-danger-600')}
        />
      </Tile>
      <Tile label={tr(asked ? 'إجمالي اللي رجّعه' : 'إجمالي اللي سدّدته')}>
        <Money value={back} currency={currency} size="l" className="gap-1.5" />
      </Tile>
      <Tile label={tr(asked ? 'إجمالي اللي سلّفته' : 'إجمالي اللي استلفته')}>
        <Money value={total} currency={currency} size="l" className="gap-1.5" />
      </Tile>
    </div>
  );
}

function Ledger({ block }: { block: Block }) {
  const { t: tr, dates } = useTranslation();
  const entries = [...block.entries].reverse();
  return (
    <div className="flex flex-col" role="table" aria-label={tr('كشف الحساب')}>
      <div
        role="row"
        className="flex items-center rounded-sm bg-bg-soft px-3.5 py-3 text-caption-medium text-ink-600"
      >
        <span role="columnheader" className="w-24 shrink-0 sm:w-40">
          {tr('التاريخ')}
        </span>
        <span role="columnheader" className="min-w-0 flex-1">
          {tr('البيان')}
        </span>
        <span role="columnheader" className="w-28 shrink-0 text-left sm:w-36">
          {tr('المبلغ')}
        </span>
        <span role="columnheader" className="w-20 shrink-0 text-left sm:w-28">
          {tr('الرصيد')}
        </span>
      </div>
      {entries.map((entry, index) => {
        const effect = balanceEffect(entry);
        return (
          <div
            key={`${entry.date}-${String(index)}`}
            role="row"
            className="flex min-h-[82px] items-center border-b border-line-default px-3.5 py-3 text-body last:border-b-0"
          >
            <span role="cell" className="w-24 shrink-0 text-ink-600 sm:w-40">
              {dates.dayMonth(entry.date)}
            </span>
            <span role="cell" className="min-w-0 flex-1 truncate text-body-strong">
              {entry.kind === 'DEBT' ? entry.title : `${tr('سداد')} · ${entry.title}`}
            </span>
            <span
              role="cell"
              className={cn(
                'tabular w-28 shrink-0 text-left text-body-strong sm:w-36',
                effect < 0 && 'text-brand-600',
              )}
            >
              <bdi dir="ltr">{formatSigned(effect)}</bdi> {tr('ج.م')}
            </span>
            <span role="cell" className="tabular w-20 shrink-0 text-left text-ink-600 sm:w-28">
              {formatAmount(Math.abs(entry.runningBalance))}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function lastPaymentLine(block: Block, lent: boolean, locale: Locale = 'ar') {
  const payment = [...block.entries].reverse().find((entry) => entry.kind === 'PAYMENT');
  if (!payment)
    return locale === 'en'
      ? lent
        ? 'Nothing repaid yet.'
        : "You haven't repaid anything yet."
      : lent
        ? say('لسه مرجّعش حاجة.', 'Nothing repaid yet.')
        : say('لسه مسدّدتش حاجة.', "You haven't repaid anything yet.");
  const days = Math.max(0, Math.floor((Date.now() - new Date(payment.date).getTime()) / DAY_MS));
  if (locale === 'en') return days === 0 ? 'Last payment today.' : `Last payment ${days} days ago.`;
  return days === 0
    ? say('آخر سداد النهارده.', 'Last payment today.')
    : say(`آخر سداد من ${daysWord(days)}.`, `Last payment ${days} days ago.`);
}

/** The open debt that has waited longest: the one a payment goes against first. */
const oldestOpen = (debts: readonly Debt[]) =>
  debts
    .filter((debt) => debt.status !== 'SETTLED')
    .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt))[0];

export function PersonPanel({ person, slot }: { person: Person; slot: number }) {
  const { t: tr, locale, currency: currencyName } = useTranslation();
  const statement = usePersonStatement(person.id);
  const debts = useDebts({ personId: person.id });
  const [paying, setPaying] = useState(false);
  const block =
    statement.data?.currencies.find((entry) => entry.currency === person.balance.currency) ??
    statement.data?.currencies[0];
  const whatsapp = whatsAppLink(person, currencyName);
  const target = oldestOpen(debts.data?.items ?? []);
  const subtitle = [maskedPhone(person.phone), person.note].filter(Boolean).join(' · ');

  return (
    <Card
      className="flex min-w-0 flex-1 flex-col gap-[18px] p-6"
      aria-label={`${tr('حساب')} ${person.name}`}
    >
      <div className="flex flex-wrap items-center gap-4">
        <PersonAvatar person={person} slot={slot} size={56} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 className="truncate text-h2">{person.name}</h2>
          {subtitle && <p className="truncate text-caption text-ink-600">{subtitle}</p>}
        </div>
        <Link
          to={`/people/${person.id}/statement`}
          className={buttonClass({ variant: 'secondary' })}
        >
          {tr('كشف PDF')}
          <FileDown className="size-[18px]" aria-hidden />
        </Link>
        {whatsapp && (
          <a
            href={whatsapp}
            target="_blank"
            rel="noreferrer"
            className={buttonClass({
              variant: 'primary',
              className: 'bg-brand-500! hover:bg-brand-600!',
            })}
          >
            {tr('فكّره على واتساب')}
            <Send className="size-[18px]" aria-hidden />
          </a>
        )}
      </div>

      {statement.isPending ? (
        <div className="grid place-items-center py-10">
          <Spinner />
        </div>
      ) : statement.isError ? (
        <ErrorNote message={messageFor(statement.error)} />
      ) : block ? (
        <>
          <Tiles person={person} block={block} />
          <Ledger block={block} />
          {person.balance.net !== 0 && (
            <div className="flex items-center gap-2.5 rounded-[16px] bg-accent-50 px-4 py-3.5">
              <Clock className="size-[18px] shrink-0" aria-hidden />
              <p className="flex-1 text-body">
                {lastPaymentLine(block, person.balance.net > 0, locale)}
              </p>
              {target && (
                <Button
                  size="sm"
                  className="h-[34px] rounded-[10px] px-3 text-caption-medium"
                  onClick={() => {
                    setPaying(true);
                  }}
                >
                  {tr('سجّل سداد')}
                </Button>
              )}
            </div>
          )}
        </>
      ) : (
        <p className="py-6 text-body text-ink-600">
          {tr('مفيش معاملات مع')} {person.name} {tr('لسه.')}
        </p>
      )}

      <Link
        to={`/people/${person.id}`}
        className="self-start text-caption-medium text-brand-600 hover:underline"
      >
        {say(`ديون ${person.name} وإدارتها`, `Manage debts with ${person.name}`)}
      </Link>

      {paying && target && (
        <PayOldestDialog
          debtId={target.id}
          onClose={() => {
            setPaying(false);
          }}
        />
      )}
    </Card>
  );
}
