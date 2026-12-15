import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useDebounced } from '@/hooks/useDebounced';
import { postSplitsPreview, unwrap, type PreviewSplit } from '@/lib/api/client';

const TYPING_PAUSE_MS = 350;

/**
 * The server's shares for the bill being typed. The request is sent once typing pauses, and the
 * numbers stay on screen while the next ones load.
 */
export function useSplitPreview(body: PreviewSplit | null) {
  const settled = useDebounced(body === null ? null : JSON.stringify(body), TYPING_PAUSE_MS);
  const query = useQuery({
    queryKey: ['split-preview', settled],
    queryFn: () =>
      unwrap(postSplitsPreview({ body: JSON.parse(settled ?? 'null') as PreviewSplit })),
    enabled: settled !== null,
    placeholderData: keepPreviousData,
  });
  return {
    preview: settled === null ? undefined : query.data,
    pending: body !== null && (settled === null || query.isFetching),
    error: query.error,
  };
}
