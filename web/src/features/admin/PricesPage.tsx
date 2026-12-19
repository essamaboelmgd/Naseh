import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type SubmitEvent } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { ErrorNote, PageError } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input, Select } from '@/components/ui/Field';
import { PageSpinner } from '@/components/ui/Spinner';
import { getAdminPrices, putAdminPrices, unwrap, messageFor } from '@/lib/api/client';
import { formatAmount, formatDay } from '@/lib/format';
import { priceEntry, type EntryKind } from './price-entry';

const kinds = [
  { value: 'GOLD', label: 'دهب' },
  { value: 'STOCK', label: 'أسهم' },
  { value: 'CRYPTO', label: 'كريبتو' },
];

export function PricesPage() {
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
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const entry = priceEntry(kind, symbol, price, name);
    setInvalid(!entry);
    if (entry) save.mutate(entry);
  };
  if (prices.isPending) return <PageSpinner />;
  if (prices.isError) return <PageError message={messageFor(prices.error)} />;
  return (
    <>
      <PageHeader
        title="أسعار الأصول"
        description="الأسعار المسجلة بتظهر للمستخدمين وبتراجع التنبيهات."
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <Card className="p-5">
          <form onSubmit={submit} className="flex flex-col gap-4">
            <Select
              label="نوع الأصل"
              value={kind}
              options={kinds}
              onChange={(event) => {
                const next = event.target.value as EntryKind;
                setKind(next);
                setSymbol(next === 'GOLD' ? '24' : '');
                setName('');
                setInvalid(false);
                save.reset();
              }}
            />
            {kind === 'GOLD' ? (
              <Select
                label="وحدة الدهب"
                value={symbol}
                options={[
                  { value: '24', label: 'جرام عيار 24' },
                  { value: 'POUND', label: 'جنيه دهب' },
                ]}
                onChange={(event) => setSymbol(event.target.value)}
              />
            ) : (
              <>
                <Input
                  label="الرمز"
                  value={symbol}
                  onChange={(event) => setSymbol(event.target.value)}
                />
                <Input
                  label="الاسم (اختياري)"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </>
            )}
            <Input
              label="سعر الوحدة بالجنيه"
              inputMode="decimal"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
            />
            <ErrorNote
              message={
                invalid
                  ? 'راجع الرمز والسعر، واكتب سعر أكبر من صفر.'
                  : save.error
                    ? messageFor(save.error)
                    : null
              }
            />
            <Button type="submit" loading={save.isPending}>
              احفظ السعر
            </Button>
            {save.isSuccess && (
              <span role="status" className="text-brand-600">
                السعر اتحفظ
              </span>
            )}
          </form>
        </Card>
        <Card className="min-w-0 p-5">
          <h2 className="mb-3 text-h3">آخر الأسعار</h2>
          {prices.data.prices.length === 0 && <p className="text-ink-600">لسه مفيش أسعار مسجلة.</p>}
          <ul className="divide-y divide-line-default">
            {prices.data.prices.map((item) => (
              <li
                key={`${item.kind}:${item.symbol}`}
                className="flex flex-wrap justify-between gap-2 py-3"
              >
                <span>
                  {item.name ?? item.symbol} · {item.symbol}
                </span>
                <span dir="ltr">{formatAmount(item.price)} ج.م</span>
                <span className="text-caption text-ink-600">{formatDay(item.asOf)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
