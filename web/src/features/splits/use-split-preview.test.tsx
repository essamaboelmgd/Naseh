import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PreviewSplit } from '@/lib/api/client';
import { useSplitPreview } from './use-split-preview';

const { postSplitsPreview } = vi.hoisted(() => ({ postSplitsPreview: vi.fn() }));

vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  postSplitsPreview,
}));

const answer = {
  subtotal: 90_000,
  taxAmount: 0,
  serviceAmount: 0,
  total: 90_000,
  shares: [
    { key: 'me', share: 45_000 },
    { key: 'p1', share: 45_000 },
  ],
};

const bill = (subtotal: number): PreviewSplit => ({
  method: 'EQUAL',
  subtotal,
  participants: [
    { key: 'me', name: 'أنا', isMe: true },
    { key: 'p1', name: 'أحمد' },
  ],
});

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useSplitPreview', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    postSplitsPreview.mockReset();
    postSplitsPreview.mockResolvedValue({ data: answer, response: { ok: true } });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('asks nothing while the bill cannot be priced', () => {
    const { result } = renderHook(() => useSplitPreview(null), { wrapper });
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(postSplitsPreview).not.toHaveBeenCalled();
    expect(result.current.preview).toBeUndefined();
    expect(result.current.pending).toBe(false);
  });

  it('waits for typing to pause, then returns the server shares', async () => {
    const { result, rerender } = renderHook(({ body }) => useSplitPreview(body), {
      wrapper,
      initialProps: { body: null as PreviewSplit | null },
    });
    rerender({ body: bill(9_000) });
    rerender({ body: bill(90_000) });
    expect(postSplitsPreview).not.toHaveBeenCalled();
    expect(result.current.pending).toBe(true);

    act(() => {
      vi.advanceTimersByTime(500);
    });
    await waitFor(() => {
      expect(result.current.preview).toEqual(answer);
    });
    expect(postSplitsPreview).toHaveBeenCalledTimes(1);
    expect(postSplitsPreview).toHaveBeenCalledWith({ body: bill(90_000) });
  });

  it('drops the numbers once the bill can no longer be priced', async () => {
    const initial: { body: PreviewSplit | null } = { body: bill(90_000) };
    const { result, rerender } = renderHook(({ body }) => useSplitPreview(body), {
      wrapper,
      initialProps: initial,
    });
    act(() => {
      vi.advanceTimersByTime(500);
    });
    await waitFor(() => {
      expect(result.current.preview).toEqual(answer);
    });
    rerender({ body: null });
    act(() => {
      vi.advanceTimersByTime(500);
    });
    await waitFor(() => {
      expect(result.current.preview).toBeUndefined();
    });
  });
});
