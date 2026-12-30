import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { FieldShell } from '@/components/ui/Field';
import { SelectMenu } from '@/components/ui/SelectMenu';
import { controlClass } from '@/components/ui/field-style';
import type { SelectOption } from '@/components/ui/select-options';
import type { PricePoint } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatDate, formatUnitPrice } from '@/lib/format';
import { say } from '@/lib/i18n/ui-text';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { usePrices } from './hooks';
import { searchSymbols } from './symbol-search';

/** What the server takes. */
const TYPABLE_SYMBOL = { STOCK: /^[A-Z0-9.]{1,12}$/, CRYPTO: /^[A-Z0-9]{2,10}$/ };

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
  if (kind === 'CRYPTO') return say(`السعر ${amount} ج.م`, `Price: ${amount} EGP`);
  const day = formatDate(price.asOf);
  return say(`آخر إقفال ${amount} ج.م، ${day}`, `Last close: ${amount} EGP, ${day}`);
}

const nameOf = (price: PricePoint) => price.name ?? price.symbol;

const toOption = (price: PricePoint): SelectOption => ({
  value: price.symbol,
  label: nameOf(price),
  detail: price.symbol,
  hint: formatUnitPrice(price.price),
});

/** A searchable list of every share or coin; a symbol that is not listed can still be used. */
export function SymbolPicker({ kind, label, value, error, disabled, onType, onPick }: Props) {
  const { t, locale } = useTranslation();
  const prices = usePrices(kind);
  const items = [...(prices.data?.prices ?? [])].sort((a, b) =>
    nameOf(a).localeCompare(nameOf(b), locale),
  );
  const symbol = value.trim().toUpperCase();
  const listed = items.find((price) => price.symbol === symbol);
  const options = [
    ...(symbol && !listed ? [{ value: symbol, label: symbol }] : []),
    ...items.map(toOption),
  ];

  const emptyMessage = (typed: string) => {
    if (prices.isPending) return t('بنجيب القايمة…');
    if (prices.isError) return t('القايمة ماجتش. اكتب الرمز أو جرّب تاني.');
    if (items.length === 0) return t('الأسعار لسه ماوصلتش. تقدر تكتب الرمز بنفسك.');
    return typed ? t('مفيش حاجة بالاسم ده في القايمة.') : null;
  };

  const unlisted = (typed: string): SelectOption[] => {
    const own = typed.trim().toUpperCase();
    if (!TYPABLE_SYMBOL[kind].test(own) || items.some((price) => price.symbol === own)) return [];
    return [{ value: own, label: say(`استخدم الرمز «${own}»`, `Use the symbol “${own}”`) }];
  };

  const chooseSymbol = (picked: string) => {
    const price = items.find((item) => item.symbol === picked);
    if (price) onPick(price);
    else onType(picked);
  };

  return (
    <FieldShell label={label} error={error} hint={priceHint(kind, listed)}>
      {({ id, describedBy, invalid }) => (
        <SelectMenu
          id={id}
          labelled
          title={label}
          describedBy={describedBy}
          invalid={invalid}
          disabled={disabled}
          value={symbol}
          options={options}
          searchable
          searchPlaceholder={
            kind === 'STOCK'
              ? t('اكتب اسم الشركة أو رمزها، زي COMI')
              : t('اكتب اسم العملة أو رمزها، زي BTC')
          }
          search={(_, typed) => [...searchSymbols(items, typed).map(toOption), ...unlisted(typed)]}
          onChange={(event) => chooseSymbol(event.target.value)}
          empty={(typed) => (
            <div className="flex flex-col items-center gap-3 pt-2">
              <p>{emptyMessage(typed)}</p>
              {prices.isError && (
                <Button size="sm" variant="secondary" onClick={() => void prices.refetch()}>
                  {t('جرّب تاني')}
                </Button>
              )}
            </div>
          )}
          className={controlClass(
            invalid,
            'flex items-center gap-2.5 text-start outline-none focus-visible:border-brand-600 aria-expanded:border-brand-600 aria-expanded:bg-bg-surface disabled:cursor-not-allowed disabled:text-ink-600',
          )}
        >
          {(chosen) => (
            <>
              <span
                dir="auto"
                className={cn(
                  'min-w-0 flex-1 truncate text-start',
                  chosen ? 'text-body-strong' : 'text-body text-ink-600',
                )}
              >
                {chosen?.label ??
                  t(kind === 'STOCK' ? 'اختار السهم من القايمة' : 'اختار العملة من القايمة')}
              </span>
              {chosen?.detail && (
                <span className="shrink-0 text-caption-medium text-ink-600">{chosen.detail}</span>
              )}
              <ChevronDown className="size-4 shrink-0 text-ink-600" aria-hidden />
            </>
          )}
        </SelectMenu>
      )}
    </FieldShell>
  );
}
