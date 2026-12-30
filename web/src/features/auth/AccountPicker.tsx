import { Check } from 'lucide-react';
import { useState } from 'react';
import { TONE_CLASSES } from '@/features/finance/tones';
import { currencyLabel } from '@/features/finance/labels';
import { cn } from '@/lib/cn';
import { formatAmount, parsePounds } from '@/lib/format';
import { useTranslation } from '@/lib/i18n/useTranslation';
import {
  ACCOUNT_CHOICES,
  draftOf,
  type AccountChoice,
  type AccountDraft,
  type Drafts,
} from './onboarding-accounts';

interface PickerProps {
  drafts: Drafts;
  currency: string;
  onChange: (key: string, draft: AccountDraft) => void;
}

export function AccountPicker({ drafts, currency, onChange }: PickerProps) {
  const [justPicked, setJustPicked] = useState<string | null>(null);
  return (
    <ul className="grid items-start gap-3 sm:grid-cols-2">
      {ACCOUNT_CHOICES.map((choice) => (
        <Tile
          key={choice.key}
          choice={choice}
          draft={draftOf(drafts, choice.key)}
          currency={currency}
          focusFirstField={justPicked === choice.key}
          onChange={(draft) => {
            if (draft.selected !== draftOf(drafts, choice.key).selected)
              setJustPicked(draft.selected ? choice.key : null);
            onChange(choice.key, draft);
          }}
        />
      ))}
    </ul>
  );
}

interface TileProps {
  choice: AccountChoice;
  draft: AccountDraft;
  currency: string;
  /** Picking a tile puts the cursor where its balance is typed. */
  focusFirstField: boolean;
  onChange: (draft: AccountDraft) => void;
}

const fieldClass =
  'flex h-12 items-center gap-2 rounded-sm border border-line-default bg-bg-surface px-3.5 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/25';
const inputClass =
  'h-full min-w-0 flex-1 bg-transparent text-ink-900 outline-none placeholder:font-normal placeholder:text-ink-600';

function Tile({ choice, draft, currency, focusFirstField, onChange }: TileProps) {
  const { t: tr } = useTranslation();
  const { icon: Icon, label } = choice;
  const { selected } = draft;
  const formatBalance = () => {
    const value = parsePounds(draft.balance);
    if (value !== null) onChange({ ...draft, balance: formatAmount(value) });
  };

  return (
    <li
      className={cn(
        'flex min-w-0 flex-col rounded-md border transition-colors',
        selected
          ? 'border-brand-500 bg-brand-50'
          : 'border-line-default bg-bg-surface hover:border-ink-400',
      )}
    >
      <label className="relative flex min-h-[68px] cursor-pointer items-center gap-3 rounded-md px-4 py-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-500">
        <span
          className={cn(
            'grid size-10 shrink-0 place-items-center rounded-sm',
            TONE_CLASSES[choice.tone],
          )}
        >
          <Icon className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1 text-body-strong">{tr(label)}</span>
        <input
          type="checkbox"
          className="absolute inset-0 cursor-pointer appearance-none rounded-md outline-none"
          aria-label={tr(label)}
          checked={selected}
          onChange={(event) => {
            onChange({ ...draft, selected: event.target.checked });
          }}
        />
        <span
          aria-hidden
          className={cn(
            'grid size-6 shrink-0 place-items-center rounded-[8px]',
            selected ? 'bg-brand-600 text-white' : 'border-2 border-ink-400',
          )}
        >
          {selected && <Check className="size-3.5" strokeWidth={3.5} />}
        </span>
      </label>

      {selected && (
        <div className="flex flex-col gap-2.5 px-4 pb-4">
          {choice.custom && (
            <div className={fieldClass}>
              <input
                aria-label={tr('اسم الحساب')}
                placeholder={tr('اسم الحساب')}
                maxLength={40}
                autoFocus={focusFirstField}
                className={cn(inputClass, 'text-body-strong')}
                value={draft.name}
                onChange={(event) => {
                  onChange({ ...draft, name: event.target.value });
                }}
              />
            </div>
          )}
          <div className={fieldClass}>
            <input
              aria-label={`${tr('رصيد')} ${tr(label)}`}
              inputMode="decimal"
              placeholder={tr(choice.kind === 'CREDIT_CARD' ? 'عليك كام؟' : 'رصيدك كام؟')}
              autoFocus={focusFirstField && !choice.custom}
              className={cn(inputClass, 'tabular text-number-m placeholder:text-body')}
              value={draft.balance}
              onChange={(event) => {
                onChange({ ...draft, balance: event.target.value });
              }}
              onBlur={formatBalance}
            />
            <span className="shrink-0 text-caption-medium text-ink-600">
              {currencyLabel(currency)}
            </span>
          </div>
        </div>
      )}
    </li>
  );
}
