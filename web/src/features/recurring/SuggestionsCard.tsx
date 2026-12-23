import { useTranslation } from '@/lib/i18n/useTranslation';
import { Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Money } from '@/features/finance/Money';
import type { RecurringSuggestions } from '@/lib/api/client';
import { FREQUENCY_LABEL } from './recurring-labels';

type Suggestion = RecurringSuggestions['items'][number];

export function SuggestionsCard({
  items,
  onFollow,
}: {
  items: readonly Suggestion[];
  onFollow: (suggestion: Suggestion) => void;
}) {
  const { t: tr } = useTranslation();
  if (items.length === 0) return null;
  return (
    <Card className="flex flex-col gap-4 border-brand-400/30 bg-brand-50 p-5">
      <CardHeader
        title={tr('لقينا اشتراكات بتتكرر')}
        description={tr('عمليات اتكررت في حساباتك. تابعها عشان تتفكّر قبل ميعادها.')}
      />
      <ul className="flex flex-col gap-2">
        {items.map((suggestion) => (
          <li
            key={`${suggestion.name}-${suggestion.accountId}`}
            className="flex flex-wrap items-center gap-3 rounded-md bg-bg-surface p-3"
          >
            <Sparkles className="size-5 shrink-0 text-brand-600" aria-hidden />
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-body-strong">{suggestion.name}</span>
              <span className="text-caption text-ink-600">
                {tr(FREQUENCY_LABEL[suggestion.frequency])}
              </span>
            </div>
            <Money value={suggestion.amount} currency={suggestion.currency} />
            <Button
              size="sm"
              onClick={() => {
                onFollow(suggestion);
              }}
            >
              {tr('تابعها')}
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
