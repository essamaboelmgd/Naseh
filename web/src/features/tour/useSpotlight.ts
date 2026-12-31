import { useEffect, useState, type RefObject } from 'react';
import { bottomInset, findVisible } from './dom';
import { EDGE, GAP, type Box } from './placement';

const PADDING = 6;
const WAIT_MS = 2500;
const CHECK_MS = 120;
const BESIDE_WIDTH = 1024;
const CARD_HEIGHT = 260;

/** Centres the target, unless that would leave the card no room above or below it. */
function bringIntoView(target: HTMLElement, cardHeight: number) {
  const { top, height } = target.getBoundingClientRect();
  const view = window.innerHeight;
  const room = (view - bottomInset() - height) / 2;
  const tight = room < cardHeight + GAP + EDGE && window.innerWidth < BESIDE_WIDTH;
  const wanted = tight || height > view ? EDGE + PADDING : (view - height) / 2;
  if (Math.abs(top - wanted) > 1) window.scrollBy({ top: top - wanted, behavior: 'instant' });
}

function holeAround(target: HTMLElement): Box {
  const rect = target.getBoundingClientRect();
  const top = Math.max(0, rect.top - PADDING);
  const left = Math.max(0, rect.left - PADDING);
  const bottom = Math.min(window.innerHeight, rect.bottom + PADDING);
  const right = Math.min(window.innerWidth, rect.right + PADDING);
  return { top, left, width: right - left, height: Math.max(0, bottom - top) };
}

const same = (a: Box | null, b: Box | null) =>
  a?.top === b?.top && a?.left === b?.left && a?.width === b?.width && a?.height === b?.height;

interface Spot {
  step: number;
  hole: Box | null;
}

/**
 * Follows the step's anchor on screen. `ready` turns true once it is found, or once waiting for
 * it is pointless.
 */
export function useSpotlight(
  step: number,
  anchor: string | undefined,
  arrived: boolean,
  card: RefObject<HTMLElement | null>,
) {
  const [spot, setSpot] = useState<Spot | null>(null);

  useEffect(() => {
    if (!arrived) return;
    let target: HTMLElement | undefined;
    let gaveUp = !anchor;
    const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => check());
    function check() {
      const found = anchor ? findVisible(`[data-tour="${anchor}"]`) : undefined;
      if (found && found !== target) {
        sizes?.observe(found);
        bringIntoView(found, card.current?.offsetHeight || CARD_HEIGHT);
      }
      target = found;
      if (!found && !gaveUp) return;
      const hole = found ? holeAround(found) : null;
      setSpot((old) => (old?.step === step && same(old.hole, hole) ? old : { step, hole }));
    }
    sizes?.observe(document.body);
    const first = window.setTimeout(check, 0);
    const timer = window.setInterval(check, CHECK_MS);
    const giveUp = window.setTimeout(() => {
      gaveUp = true;
      check();
    }, WAIT_MS);
    window.addEventListener('resize', check);
    window.addEventListener('scroll', check, true);
    return () => {
      sizes?.disconnect();
      window.clearTimeout(first);
      window.clearInterval(timer);
      window.clearTimeout(giveUp);
      window.removeEventListener('resize', check);
      window.removeEventListener('scroll', check, true);
    };
  }, [step, anchor, arrived, card]);

  const current = spot?.step === step ? spot : null;
  return { hole: current?.hole ?? null, ready: current !== null };
}
