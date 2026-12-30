import { useEffect, useRef } from 'react';

/** Scrolls a sideways list so the marked child is in view, without moving the page. */
export function useCenterChild<T extends HTMLElement>(key: string) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const list = ref.current;
    const child = list?.querySelector('[data-center]');
    if (!list || !child || typeof list.scrollBy !== 'function') return;
    const outer = list.getBoundingClientRect();
    const inner = child.getBoundingClientRect();
    list.scrollBy({ left: inner.left + inner.width / 2 - (outer.left + outer.width / 2) });
  }, [key]);
  return ref;
}
