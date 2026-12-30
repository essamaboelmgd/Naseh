import { useId, useState, type KeyboardEvent } from 'react';
import { FieldShell } from '@/components/ui/Field';
import { controlClass } from '@/components/ui/field-style';
import type { PricePoint } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatDate, formatUnitPrice } from '@/lib/format';
import { say } from '@/lib/i18n/ui-text';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { usePrices } from './hooks';
import { searchSymbols } from './symbol-search';

interface Props {
  kind: 'STOCK' | 'CRYPTO';
  label: string;
  value: string;
  error?: string | undefined;
  disabled?: boolean;
  onType: (symbol: string) => void;
  onPick: (price: PricePoint) => void;
}

function priceHint(kind: Props['kind'], price: PricePoint | undefined) {
  if (!price) return undefined;
  const amount = formatUnitPrice(price.price);
  const name = price.name ? `${price.name} · ` : '';
  if (kind === 'CRYPTO') return say(`${name}السعر ${amount} ج.م`, `${name}Price: ${amount} EGP`);
  const day = formatDate(price.asOf);
  return say(`${name}آخر إقفال ${amount} ج.م، ${day}`, `${name}Last close: ${amount} EGP, ${day}`);
}

/** Finds a share or a coin by its name or symbol; a symbol that is not listed can still be typed. */
export function SymbolPicker({ kind, label, value, error, disabled, onType, onPick }: Props) {
  const { t } = useTranslation();
  const prices = usePrices(kind);
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const items = prices.data?.prices ?? [];
  const chosen = items.find((price) => price.symbol === value.trim().toUpperCase());
  const matches = searchSymbols(items, value);
  const expanded = open && !disabled && matches.length > 0;
  const optionId = (index: number) => `${listId}-${index}`;

  const pick = (price: PricePoint) => {
    onPick(price);
    setOpen(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!expanded) {
        setOpen(true);
        return;
      }
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((active + step + matches.length) % matches.length);
      return;
    }
    if (!expanded) return;
    const highlighted = matches[active];
    if (event.key === 'Enter' && highlighted) {
      event.preventDefault();
      pick(highlighted);
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    }
  };

  return (
    <FieldShell label={label} error={error} hint={expanded ? undefined : priceHint(kind, chosen)}>
      {({ id, describedBy, invalid }) => (
        <>
          <div className={controlClass(invalid, 'flex items-center gap-2.5')}>
            <input
              id={id}
              role="combobox"
              aria-expanded={expanded}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={expanded ? optionId(active) : undefined}
              aria-describedby={describedBy}
              aria-invalid={invalid || undefined}
              autoComplete="off"
              dir="auto"
              disabled={disabled}
              placeholder={
                kind === 'STOCK'
                  ? t('اكتب اسم الشركة أو رمزها، زي COMI')
                  : t('اكتب اسم العملة أو رمزها، زي BTC')
              }
              className="h-full min-w-0 flex-1 bg-transparent text-body text-ink-900 outline-none placeholder:text-ink-600"
              value={value}
              onFocus={() => setOpen(!chosen)}
              onBlur={() => setOpen(false)}
              onKeyDown={onKeyDown}
              onChange={(event) => {
                onType(event.target.value.toUpperCase());
                setActive(0);
                setOpen(true);
              }}
            />
          </div>
          <ul
            id={listId}
            role="listbox"
            aria-label={t('الاقتراحات')}
            hidden={!expanded}
            className="max-h-64 overflow-y-auto rounded-sm border border-line-default bg-bg-surface p-1"
          >
            {expanded &&
              matches.map((price, index) => (
                <li
                  key={price.symbol}
                  id={optionId(index)}
                  role="option"
                  aria-selected={index === active}
                  // Keeps the focus in the field, so the list is still there when the click lands.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => pick(price)}
                  onMouseEnter={() => setActive(index)}
                  className={cn(
                    'flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-sm px-3 py-2',
                    index === active && 'bg-bg-soft',
                  )}
                >
                  <span className="min-w-0">
                    <span dir="auto" className="block truncate text-body-strong">
                      {price.name ?? price.symbol}
                    </span>
                    <span dir="ltr" className="block text-caption text-ink-600 rtl:text-right">
                      {price.symbol}
                    </span>
                  </span>
                  <span className="shrink-0 text-caption-medium text-ink-600">
                    {formatUnitPrice(price.price)} {t('ج.م')}
                  </span>
                </li>
              ))}
          </ul>
        </>
      )}
    </FieldShell>
  );
}
