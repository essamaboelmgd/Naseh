import { useTranslation } from '@/lib/i18n/useTranslation';

const SOURCES = {
  gold: {
    label: 'سعر الدولار من',
    name: 'Exchange Rate API',
    url: 'https://www.exchangerate-api.com',
  },
  crypto: { label: 'السعر من', name: 'CoinGecko', url: 'https://www.coingecko.com' },
} as const;

/** The credit line the free price providers ask for beside their numbers. */
export function PriceSource({ of }: { of: keyof typeof SOURCES }) {
  const { t } = useTranslation();
  const { label, name, url } = SOURCES[of];
  return (
    <p className="text-caption text-ink-500">
      {t(label)}{' '}
      <a href={url} target="_blank" rel="noopener noreferrer" className="underline" dir="ltr">
        {name}
      </a>
    </p>
  );
}
