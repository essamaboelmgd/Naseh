import { useSearchParams } from 'react-router';
import { cairoDateKey } from '@/lib/date-key';
import { periodFrom } from './period';

export function usePeriod() {
  const [params, setParams] = useSearchParams();
  const { choice, from, to } = periodFrom(params, cairoDateKey(new Date().toISOString()));
  const change = (values: Record<string, string>) => {
    setParams(
      (previous) => {
        const kept = [...previous].filter(([key]) => !['period', 'from', 'to'].includes(key));
        return [...kept, ...Object.entries(values)];
      },
      { replace: true },
    );
  };
  return { choice, from, to, change };
}
