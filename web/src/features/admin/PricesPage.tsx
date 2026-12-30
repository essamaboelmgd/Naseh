import { useTranslation } from '@/lib/i18n/useTranslation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type SubmitEvent } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { ErrorNote, PageError } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input, Select } from '@/components/ui/Field';
import { SearchField } from '@/components/ui/SearchField';
import { PageSpinner } from '@/components/ui/Spinner';
import { getAdminPrices, putAdminPrices, unwrap, messageFor } from '@/lib/api/client';
import { formatAmount } from '@/lib/format';
import { searchSymbols } from '@/features/holdings/symbol-search';
import { priceEntry, type EntryKind } from './price-entry';

const kinds = [
  { value: 'GOLD', label: 'دهب' },
  { value: 'STOCK', label: 'أسهم' },
  { value: 'CRYPTO', label: 'كريبتو' },
];

export function PricesPage() {
  const { dates } = useTranslation();
  const { t: translateCopy } = useTranslation();
  const client = useQueryClient();
  const prices = useQuery({
    queryKey: ['admin', 'prices'],
    queryFn: () => unwrap(getAdminPrices()),
  });
  const save = useMutation({
    mutationFn: (entry: NonNullable<ReturnType<typeof priceEntry>>) =>
      unwrap(putAdminPrices({ body: { prices: [entry] } })),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['admin', 'prices'] }),
        client.invalidateQueries({ queryKey: ['finance'] }),
      ]);
    },
  });
  const [kind, setKind] = useState<EntryKind>('GOLD');
  const [symbol, setSymbol] = useState('24');
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [search, setSearch] = useState('');
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const entry = priceEntry(kind, symbol, price, name);
    setInvalid(!entry);
    if (entry) save.mutate(entry);
  };
  if (prices.isPending) return <PageSpinner />;
  if (prices.isError) return <PageError message={messageFor(prices.error)} />;
  const shown = search.trim()
    ? searchSymbols(prices.data.prices, search, prices.data.prices.length)
    : prices.data.prices;
  return (
    <>
      <PageHeader
        title={translateCopy('أسعار الأصول')}
        description={translateCopy('الأسعار المسجلة بتظهر للمستخدمين وبتراجع التنبيهات.')}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <Card className="p-5">
          <form onSubmit={submit} className="flex flex-col gap-4">
            <Select
              label={translateCopy('نوع الأصل')}
              value={kind}
              options={kinds.map((entry) => ({ ...entry, label: translateCopy(entry.label) }))}
              onChange={(event) => {
                const next = event.target.value as EntryKind;
                setKind(next);
                setSymbol(next === 'GOLD' ? '24' : '');
                setName('');
                setInvalid(false);
                save.reset();
              }}
            />
            {kind === 'STOCK' && (
              <p className="text-caption text-ink-600">
                {translateCopy(
                  'الأسهم بتتحدث لوحدها كل يوم تداول بعد الإقفال. اكتب سعر بإيدك بس لو في غلطة.',
                )}
              </p>
            )}
            {kind === 'GOLD' ? (
              <Select
                label={translateCopy('وحدة الدهب')}
                value={symbol}
                options={[
                  { value: '24', label: translateCopy('جرام عيار 24') },
                  { value: 'POUND', label: translateCopy('جنيه دهب') },
                ]}
                onChange={(event) => setSymbol(event.target.value)}
              />
            ) : (
              <>
                <Input
                  label={translateCopy('الرمز')}
                  value={symbol}
                  onChange={(event) => setSymbol(event.target.value)}
                />
                <Input
                  label={translateCopy('الاسم (اختياري)')}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </>
            )}
            <Input
              label={translateCopy('سعر الوحدة بالجنيه')}
              inputMode="decimal"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
            />
            <ErrorNote
              message={
                invalid
                  ? translateCopy('راجع الرمز والسعر، واكتب سعر أكبر من صفر.')
                  : save.error
                    ? messageFor(save.error)
                    : null
              }
            />
            <Button type="submit" loading={save.isPending}>
              {translateCopy('احفظ السعر')}
            </Button>
            {save.isSuccess && (
              <span role="status" className="text-brand-600">
                {translateCopy('السعر اتحفظ')}
              </span>
            )}
          </form>
        </Card>
        <Card className="min-w-0 p-5">
          <h2 className="mb-3 text-h3">{translateCopy('آخر الأسعار')}</h2>
          {prices.data.prices.length > 0 && (
            <SearchField
              label={translateCopy('دوّر في الأسعار')}
              placeholder={translateCopy('دوّر في الأسعار')}
              value={search}
              onChange={setSearch}
              className="mb-3"
            />
          )}
          {prices.data.prices.length > 0 && shown.length === 0 && (
            <p className="text-ink-600">{translateCopy('مفيش سعر بالاسم ده.')}</p>
          )}
          {prices.data.prices.length === 0 && (
            <p className="text-ink-600">{translateCopy('لسه مفيش أسعار مسجلة.')}</p>
          )}
          <ul className="max-h-[560px] divide-y divide-line-default overflow-y-auto">
            {shown.map((item) => (
              <li
                key={`${item.kind}:${item.symbol}`}
                className="flex flex-wrap justify-between gap-2 py-3"
              >
                <span dir="auto" className="min-w-0 flex-1">
                  {item.name ?? item.symbol} · {item.symbol}
                </span>
                <span dir="ltr">
                  {formatAmount(item.price)} {translateCopy('ج.م')}
                </span>
                <span className="text-caption text-ink-600">{dates.day(item.asOf)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
