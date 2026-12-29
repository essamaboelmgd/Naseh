import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { formatCount } from '@/lib/format';
import { SIGNUP_NOUN, countNoun } from '@/lib/plural';

interface Point {
  date: string;
  count: number;
}

export function SignupChart({ data }: { data: readonly Point[] }) {
  const { dates } = useTranslation();
  const max = Math.max(1, ...data.map((point) => point.count));
  const total = data.reduce((sum, point) => sum + point.count, 0);
  const first = data[0];
  const last = data.at(-1);

  return (
    <figure className="flex flex-col gap-3">
      <div
        dir="ltr"
        className="flex h-40 items-end gap-[3px]"
        role="img"
        aria-label={say(
          `${countNoun(total, SIGNUP_NOUN)} في آخر 30 يوم`,
          `${countNoun(total, SIGNUP_NOUN)} in the last 30 days`,
        )}
      >
        {data.map((point) => (
          <div key={point.date} className="group relative flex h-full flex-1 items-end">
            <div
              className="w-full rounded-t-[4px] bg-brand-400 transition-colors group-hover:bg-brand-600"
              style={{
                height: `${Math.max(point.count === 0 ? 2 : 6, (point.count / max) * 100)}%`,
                opacity: point.count === 0 ? 0.25 : 1,
              }}
            />
            <span className="pointer-events-none absolute -top-8 left-1/2 hidden -translate-x-1/2 rounded-[6px] bg-ink-900 px-2 py-1 text-micro whitespace-nowrap text-white group-hover:block">
              {dates.shortDate(point.date)} · {formatCount(point.count)}
            </span>
          </div>
        ))}
      </div>
      {first && last && (
        <figcaption dir="ltr" className="flex justify-between text-micro text-ink-400">
          <span>{dates.shortDate(first.date)}</span>
          <span>{dates.shortDate(last.date)}</span>
        </figcaption>
      )}
    </figure>
  );
}
