const PHONE = '(max-width: 639px)';
const GAP = 6;
const EDGE = 8;
const MIN_WIDTH = 220;
const MAX_HEIGHT = 340;
const SHEET_SHARE = 0.75;

export const opensAsSheet = (): boolean => window.matchMedia(PHONE).matches;

/** The part of the screen left above the on-screen keyboard. */
function visibleArea() {
  const view = window.visualViewport;
  return { top: view?.offsetTop ?? 0, height: view?.height ?? window.innerHeight };
}

function placeSheet(popup: HTMLElement) {
  const { top, height } = visibleArea();
  Object.assign(popup.style, {
    left: '0px',
    top: 'auto',
    bottom: `${Math.max(0, window.innerHeight - top - height)}px`,
    width: '100%',
    maxHeight: `${height * SHEET_SHARE}px`,
  });
}

function placeUnder(popup: HTMLElement, trigger: HTMLElement) {
  const { top, height } = visibleArea();
  const box = trigger.getBoundingClientRect();
  const below = top + height - box.bottom - GAP - EDGE;
  const above = box.top - top - GAP - EDGE;
  const wanted = Math.min(MAX_HEIGHT, popup.scrollHeight);
  const goesUp = below < wanted && above > below;
  const width = Math.min(Math.max(box.width, MIN_WIDTH), window.innerWidth - EDGE * 2);
  const rtl = getComputedStyle(trigger).direction === 'rtl';
  const start = rtl ? box.right - width : box.left;
  const left = Math.min(Math.max(start, EDGE), window.innerWidth - width - EDGE);
  Object.assign(popup.style, {
    left: `${left}px`,
    top: goesUp ? 'auto' : `${box.bottom + GAP}px`,
    bottom: goesUp ? `${window.innerHeight - box.top + GAP}px` : 'auto',
    width: `${width}px`,
    maxHeight: `${Math.min(MAX_HEIGHT, goesUp ? above : below)}px`,
  });
}

export function placePopup(popup: HTMLElement, trigger: HTMLElement, sheet: boolean): void {
  if (sheet) placeSheet(popup);
  else placeUnder(popup, trigger);
}
