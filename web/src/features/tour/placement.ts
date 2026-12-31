export interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface Size {
  width: number;
  height: number;
}

export const EDGE = 12;
export const GAP = 14;
const PHONE = 640;

const clamp = (value: number, max: number) => Math.max(EDGE, Math.min(value, max));

/**
 * Where the card goes so it stays on screen and off the target. Phones dock it to the bottom or
 * top; wider screens put it below, above or beside the target.
 */
export function placeCard(target: Box | null, card: Size, view: Size, inset = 0) {
  const maxLeft = view.width - card.width - EDGE;
  const maxTop = view.height - card.height - EDGE;
  const middle = clamp((view.width - card.width) / 2, maxLeft);
  if (!target) return { left: middle, top: clamp((view.height - card.height) / 2, maxTop) };

  const below = target.top + target.height + GAP;
  const above = target.top - GAP - card.height;
  const floor = view.height - inset - EDGE - card.height;
  const roomierTop = target.top > view.height - target.top - target.height;
  const fallback = roomierTop ? EDGE : clamp(floor, maxTop);

  if (view.width < PHONE) {
    if (floor >= below) return { left: middle, top: floor };
    return { left: middle, top: above >= EDGE ? EDGE : fallback };
  }

  const centred = clamp(target.left + target.width / 2 - card.width / 2, maxLeft);
  if (below <= floor) return { left: centred, top: below };
  if (above >= EDGE) return { left: centred, top: above };

  const level = clamp(target.top + target.height / 2 - card.height / 2, maxTop);
  const after = target.left + target.width + GAP;
  if (after <= maxLeft) return { left: after, top: level };
  const before = target.left - GAP - card.width;
  if (before >= EDGE) return { left: before, top: level };
  return { left: centred, top: fallback };
}
