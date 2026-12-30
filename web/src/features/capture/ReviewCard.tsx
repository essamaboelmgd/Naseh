import { currencyLabel, categoryName, formatSigned } from '@/features/finance/labels';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { Check, ChevronDown, CircleHelp, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { SelectMenu } from '@/components/ui/SelectMenu';
import { chipClass } from '@/components/ui/chip-style';
import { CATEGORY_ICONS } from '@/features/finance/icon-maps';
import type { Account, CaptureCandidate, Category, ConfirmCapture } from '@/lib/api/client';
import { formatDate, formatTime } from '@/lib/format';
import { sourceLabel } from './source-label';

export function ReviewCard({
  item,
  categories,
  accounts,
  busy,
  onConfirm,
  onDismiss,
}: {
  item: CaptureCandidate;
  categories: Category[];
  accounts: Account[];
  busy: boolean;
  onConfirm: (body: ConfirmCapture) => void;
  onDismiss: () => void;
}) {
  const { t: tr } = useTranslation();
  const eligible = accounts.filter(
    (account) => !account.archived && account.currency === item.currency,
  );
  const [accountId, setAccountId] = useState(
    item.accountId ?? (eligible.length === 1 ? (eligible[0]?.id ?? '') : ''),
  );
  const [categoryId, setCategoryId] = useState('');
  const [expanded, setExpanded] = useState(false);
  const choices = categories.filter(
    (category) => !category.archived && category.kind === item.type,
  );
  const shown = expanded
    ? choices
    : choices.filter((category, index) => index < 4 || category.id === categoryId);
  const valid =
    eligible.some((account) => account.id === accountId) &&
    choices.some((category) => category.id === categoryId);
  const lockedAccount = item.source === 'STATEMENT' && Boolean(item.accountId);
  const account = eligible.find((entry) => entry.id === accountId);
  const sourceName = item.sender ?? accounts.find((entry) => entry.id === item.accountId)?.name;

  return (
    <article className="rounded-[20px] border border-warning-500 bg-bg-surface p-4 sm:p-5">
      <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(210px,40%)]">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-field bg-bg-soft text-ink-600">
              <CircleHelp className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="break-words text-body-strong">
                {item.title || item.sender || tr(sourceLabel(item.source))}
              </h3>
              <p className="text-caption text-ink-600">
                {sourceName || tr(sourceLabel(item.source))} ·{' '}
                {item.type === 'INCOME' ? tr('دخل') : tr('مصروف')} · {formatDate(item.occurredAt)}
              </p>
            </div>
            <strong
              className={
                item.type === 'INCOME' ? 'shrink-0 text-brand-600' : 'shrink-0 text-ink-900'
              }
            >
              <bdi dir="ltr">
                {formatSigned(item.type === 'INCOME' ? item.amount : -item.amount)}
              </bdi>{' '}
              {currencyLabel(item.currency)}
            </strong>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <div
              role="radiogroup"
              aria-label={tr('فئة العملية')}
              className="flex flex-wrap gap-1.5"
            >
              {shown.map((category) => {
                const Icon = CATEGORY_ICONS[category.icon];
                return (
                  <button
                    key={category.id}
                    type="button"
                    role="radio"
                    aria-checked={categoryId === category.id}
                    className={chipClass(categoryId === category.id, 'h-8 px-3')}
                    disabled={busy}
                    onClick={() => {
                      setCategoryId(category.id);
                    }}
                  >
                    <Icon aria-hidden />
                    {categoryName(category)}
                  </button>
                );
              })}
            </div>
            {choices.length > 4 && (
              <button
                type="button"
                aria-expanded={expanded}
                className={chipClass(false, 'h-8 px-3')}
                onClick={() => {
                  setExpanded(!expanded);
                }}
              >
                {expanded ? tr('أقل') : 'كل الفئات'}
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={onDismiss}
              className="inline-flex h-8 items-center gap-1.5 rounded-pill bg-bg-soft px-3 text-caption-medium text-ink-900 hover:bg-line-default disabled:opacity-50"
            >
              <X className="size-4" aria-hidden />
              {tr('تجاهل')}
            </button>
          </div>
          {!choices.length && (
            <p className="text-caption text-ink-600">{tr('مفيش فئات متاحة للنوع ده.')}</p>
          )}
          {categoryId && (
            <div className="flex flex-wrap items-center gap-2">
              {lockedAccount || eligible.length === 1 ? (
                <span className="text-caption text-ink-600">
                  {tr('الحساب ·')} {account?.name ?? tr('غير متاح')}
                </span>
              ) : (
                <SelectMenu
                  title={tr('الحساب')}
                  value={accountId}
                  disabled={busy}
                  options={eligible.map((entry) => ({
                    value: entry.id,
                    label: entry.name,
                    hint: entry.currency,
                  }))}
                  onChange={(event) => setAccountId(event.target.value)}
                  className="inline-flex h-11 max-w-full items-center gap-2 rounded-sm bg-bg-soft px-3 text-caption-medium text-ink-900"
                >
                  {(chosen) => (
                    <>
                      <span className="truncate">{chosen?.label ?? tr('اختار حساب')}</span>
                      <ChevronDown className="size-4 text-ink-600" aria-hidden />
                    </>
                  )}
                </SelectMenu>
              )}
              <Button
                size="sm"
                icon={<Check />}
                disabled={!valid || busy}
                onClick={() => {
                  if (valid)
                    onConfirm({
                      type: item.type,
                      accountId,
                      categoryId,
                      amount: item.amount,
                      title: item.title,
                      occurredAt: item.occurredAt,
                    });
                }}
              >
                {tr('أكّد وسجّل')}
              </Button>
            </div>
          )}
          {eligible.length === 0 && (
            <p className="text-caption text-danger-600">{tr('محتاج حساب نشط بنفس العملة.')}</p>
          )}
        </div>
        <div className="min-w-0 rounded-field bg-bg-soft p-3.5">
          <p className="mb-1 text-micro text-ink-400">{tr('معاينة المصدر')}</p>
          {item.title && (
            <p dir="auto" className="break-words text-caption-medium text-ink-900">
              {item.title}
            </p>
          )}
          <p dir="auto" className="break-words text-caption text-ink-600">
            {[
              tr(sourceLabel(item.source)),
              sourceName,
              formatDate(item.occurredAt),
              formatTime(item.occurredAt),
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          {item.source === 'SMS' && (
            <p className="mt-1 text-micro text-ink-600">{tr('نص الرسالة الأصلية غير محفوظ.')}</p>
          )}
        </div>
      </div>
    </article>
  );
}
