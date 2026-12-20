import { useTranslation } from '@/lib/i18n/useTranslation';
import { Check } from 'lucide-react';
import { TONE_CLASSES } from '@/features/finance/tones';
import { currencyLabel } from '@/features/finance/labels';
import { cn } from '@/lib/cn';
import { formatAmount, parsePounds } from '@/lib/format';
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
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(4,minmax(0,159px))]">
      {ACCOUNT_CHOICES.map((choice) => (
        <Tile
          key={choice.key}
          choice={choice}
          draft={draftOf(drafts, choice.key)}
          currency={currency}
          onChange={(draft) => {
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
  onChange: (draft: AccountDraft) => void;
}

const inlineInput =
  'relative z-10 min-w-0 bg-transparent outline-none placeholder:font-normal placeholder:text-ink-400';

function Tile({ choice, draft, currency, onChange }: TileProps) {
  const { t: tr } = useTranslation();
  const { icon: Icon, label } = choice;
  const { selected } = draft;
  return (
    <li
      className={cn(
        'relative flex min-w-0 flex-col items-start gap-2.5 rounded-[18px] p-4 transition-colors focus-within:ring-2 focus-within:ring-brand-500/40',
        selected
          ? 'border-[1.5px] border-brand-500 bg-brand-50'
          : 'border border-line-default bg-bg-surface hover:border-ink-400',
      )}
    >
      <label className="flex w-full items-center justify-end">
        <span
          className={cn('grid size-10 place-items-center rounded-sm', TONE_CLASSES[choice.tone])}
        >
          <Icon className="size-5" aria-hidden />
        </span>
        <input
          type="checkbox"
          className="absolute inset-0 cursor-pointer appearance-none rounded-[18px] outline-none"
          aria-label={tr(label)}
          checked={selected}
          onChange={(event) => {
            onChange({ ...draft, selected: event.target.checked });
          }}
        />
        <span
          aria-hidden
          className={cn(
            'grid size-[22px] shrink-0 place-items-center rounded-[8px]',
            selected ? 'bg-brand-500 text-white' : 'border-2 border-line-default',
          )}
        >
          {selected && <Check className="size-3" strokeWidth={3.5} />}
        </span>
      </label>

      {choice.custom && selected ? (
        <input
          aria-label={tr('اسم الحساب')}
          placeholder={tr('اسم الحساب')}
          maxLength={40}
          className={`${inlineInput} w-full text-body-strong`}
          value={draft.name}
          onChange={(event) => {
            onChange({ ...draft, name: event.target.value });
          }}
        />
      ) : (
        <span aria-hidden className="text-body-strong">
          {tr(label)}
        </span>
      )}

      {selected ? (
        <span className="flex w-full items-center gap-1 text-caption-medium">
          <input
            aria-label={`${tr('رصيد')} ${tr(label)}`}
            inputMode="decimal"
            dir="ltr"
            placeholder={tr(choice.kind === 'CREDIT_CARD' ? 'عليك كام؟' : 'رصيدك كام؟')}
            className={`${inlineInput} field-sizing-content max-w-[80%] text-right`}
            value={draft.balance}
            onChange={(event) => {
              onChange({ ...draft, balance: event.target.value });
            }}
            onBlur={() => {
              const value = parsePounds(draft.balance);
              if (value !== null) onChange({ ...draft, balance: formatAmount(value) });
            }}
          />
          {currencyLabel(currency)}
        </span>
      ) : (
        <span aria-hidden className="text-caption-medium text-ink-400">
          —
        </span>
      )}
    </li>
  );
}
