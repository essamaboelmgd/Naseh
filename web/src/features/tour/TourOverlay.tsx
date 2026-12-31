import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { formatCount } from '@/lib/format';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { bottomInset } from './dom';
import { placeCard } from './placement';
import type { TourStep } from './steps';
import { useSpotlight } from './useSpotlight';

interface TourOverlayProps {
  step: TourStep;
  index: number;
  count: number;
  arrived: boolean;
  onNext: () => void;
  onBack: () => void;
  onSkip: () => void;
}

export function TourOverlay(props: TourOverlayProps) {
  const { step, index, count, arrived, onNext, onBack, onSkip } = props;
  const { t: tr, dir, locale } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const bodyId = useId();
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const { hole, ready } = useSpotlight(index, step.anchor, arrived, card);
  const last = index === count - 1;
  // 'تم' already reads as "Complete" elsewhere in the dictionary.
  const done = locale === 'en' ? 'Done' : 'تم';
  const progress = `${tr('خطوة')} ${formatCount(index + 1)} ${tr('من')} ${formatCount(count)}`;

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  useEffect(() => {
    card.current?.focus({ preventScroll: true });
  }, [index]);

  useLayoutEffect(() => {
    const element = card.current;
    if (!element) return;
    const place = () => {
      const next = placeCard(
        hole,
        { width: element.offsetWidth, height: element.offsetHeight },
        { width: window.innerWidth, height: window.innerHeight },
        bottomInset(),
      );
      setPosition((old) => (old.top === next.top && old.left === next.left ? old : next));
    };
    place();
    window.addEventListener('resize', place);
    const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place);
    sizes?.observe(element);
    return () => {
      window.removeEventListener('resize', place);
      sizes?.disconnect();
    };
  }, [hole, index]);

  const onKeyDown = (event: KeyboardEvent) => {
    event.stopPropagation();
    if (event.key !== 'Escape') return;
    event.preventDefault();
    onSkip();
  };

  return (
    <dialog
      ref={dialog}
      dir={dir}
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      onClose={onSkip}
      onCancel={(event) => {
        event.preventDefault();
        onSkip();
      }}
      onKeyDown={onKeyDown}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden border-0 bg-transparent p-0 text-ink-900 backdrop:bg-transparent print:hidden"
    >
      {hole ? (
        <div
          aria-hidden
          data-testid="tour-spotlight"
          style={hole}
          className="pointer-events-none absolute rounded-md border-2 border-white/90 shadow-[0_0_0_200vmax] shadow-black/70 transition-[top,left,width,height] duration-300 motion-reduce:transition-none"
        />
      ) : (
        <div aria-hidden className="absolute inset-0 bg-black/70" />
      )}
      <div
        ref={card}
        tabIndex={-1}
        data-testid="tour-card"
        data-ready={ready}
        style={position}
        className={cn(
          'absolute flex max-h-[calc(100dvh-24px)] w-[min(360px,calc(100vw-24px))] flex-col gap-3 overflow-y-auto rounded-lg border border-line-default bg-bg-surface p-5 shadow-float',
          !ready && 'opacity-0',
        )}
      >
        <div className="flex min-h-11 items-center justify-between gap-3">
          <p className="text-caption-medium text-ink-600">{progress}</p>
          {!last && (
            <Button variant="ghost" onClick={onSkip}>
              {tr('تخطي')}
            </Button>
          )}
        </div>
        <div aria-hidden className="h-1.5 shrink-0 overflow-hidden rounded-pill bg-line-default">
          <div
            className="h-full rounded-pill bg-brand-500"
            style={{ width: `${((index + 1) / count) * 100}%` }}
          />
        </div>
        <h2 id={titleId} className="text-h3">
          {tr(step.title)}
        </h2>
        <p id={bodyId} className="text-body text-ink-600">
          {tr(step.body)}
        </p>
        <p aria-live="polite" className="sr-only">
          {`${progress}: ${tr(step.title)}`}
        </p>
        <div className="flex gap-2.5">
          {index > 0 && (
            <Button variant="secondary" className="flex-1" onClick={onBack}>
              {tr('رجوع')}
            </Button>
          )}
          <Button variant="brand" className="flex-[2]" onClick={onNext}>
            {last ? done : tr('التالي')}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
