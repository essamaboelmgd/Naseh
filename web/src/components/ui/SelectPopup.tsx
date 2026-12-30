import { Check, Search, X } from 'lucide-react';
import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { cn } from '@/lib/cn';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { closeOnBack } from './close-on-back';
import { opensAsSheet, placePopup } from './popup-position';
import {
  searchOptions,
  typeAhead,
  type SelectGroup,
  type SelectOption,
  type SelectSearch,
} from './select-options';

const TYPE_AHEAD_PAUSE_MS = 600;
/** A touch screen may deliver the click this long after the finger is lifted. */
const LATE_CLICK_MS = 500;

/** Keeps the click that follows an outside tap from reaching what was under it. */
function swallowNextClick() {
  const swallow = (click: MouseEvent) => {
    release();
    // A click made from the keyboard is never the rest of a tap.
    if (click.detail === 0) return;
    click.preventDefault();
    click.stopPropagation();
  };
  const release = () => {
    document.removeEventListener('click', swallow, true);
    document.removeEventListener('pointerdown', release, true);
  };
  const releaseLater = () => window.setTimeout(release, LATE_CLICK_MS);
  document.addEventListener('click', swallow, true);
  document.addEventListener('pointerdown', release, true);
  document.addEventListener('pointerup', releaseLater, { once: true });
  document.addEventListener('pointercancel', release, { once: true });
}

/** The next control inside the popup, if Tab has one left to reach before leaving it. */
function nextStop(popup: HTMLElement | null, backwards: boolean) {
  const focused = document.activeElement;
  const stops = [...(popup?.querySelectorAll<HTMLElement>('button, input, [role=listbox]') ?? [])];
  const reachable = stops.filter((stop) => stop === focused || stop.tabIndex >= 0);
  return reachable[reachable.findIndex((stop) => stop === focused) + (backwards ? -1 : 1)];
}

interface SelectPopupProps {
  id: string;
  title: string;
  trigger: RefObject<HTMLButtonElement | null>;
  value: string;
  options: readonly SelectOption[];
  groups: readonly SelectGroup[];
  searchable: boolean;
  search?: SelectSearch | undefined;
  searchPlaceholder?: string | undefined;
  /** Shown in place of the "no results" line, given what was typed. */
  empty?: ((typed: string) => ReactNode) | undefined;
  onPick: (value: string) => void;
  onClose: () => void;
}

/** The open list: a card under its field, and a sheet from the bottom on phones. */
export function SelectPopup({
  id,
  title,
  trigger,
  value,
  options,
  groups,
  searchable,
  search = searchOptions,
  searchPlaceholder,
  empty,
  onPick,
  onClose,
}: SelectPopupProps) {
  const { t } = useTranslation();
  const popup = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const searchField = useRef<HTMLInputElement>(null);
  const typed = useRef({ text: '', at: 0 });
  const [sheet] = useState(opensAsSheet);
  const [query, setQuery] = useState('');
  const sections = [{ label: '', options }, ...groups]
    .map((section) => ({
      ...section,
      options: query.trim() ? search(section.options, query) : section.options,
    }))
    .filter((section) => section.options.length > 0);
  const shown = sections.flatMap((section) => section.options);
  const [active, setActive] = useState(() =>
    Math.max(
      0,
      shown.findIndex((option) => option.value === value),
    ),
  );
  const optionId = (index: number) => `${id}-option-${index}`;
  const activeId = shown[active] ? optionId(active) : undefined;

  useLayoutEffect(() => {
    const node = popup.current;
    const anchor = trigger.current;
    if (!node || !anchor) return;
    if ('showPopover' in node) node.showPopover();
    const place = () => placePopup(node, anchor, sheet);
    place();
    // On phones the keyboard would cover the list before it is read, so the search waits for a tap.
    (sheet ? list.current : (searchField.current ?? list.current))?.focus({ preventScroll: true });
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    window.visualViewport?.addEventListener('resize', place);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      window.visualViewport?.removeEventListener('resize', place);
    };
  }, [trigger, sheet]);

  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' });
  }, [activeId]);

  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      if (popup.current?.contains(event.target as Node)) return;
      swallowNextClick();
      onClose();
    };
    document.addEventListener('pointerdown', closeOutside, true);
    return () => document.removeEventListener('pointerdown', closeOutside, true);
  }, [onClose]);

  useEffect(() => closeOnBack(onClose), [onClose]);

  const move = (index: number) => {
    if (shown.length > 0) setActive((index + shown.length) % shown.length);
  };

  const jumpTo = (key: string, now: number) => {
    const text = now - typed.current.at > TYPE_AHEAD_PAUSE_MS ? key : typed.current.text + key;
    typed.current = { text, at: now };
    const found = typeAhead(shown, text, text.length === 1 ? active + 1 : active);
    if (found >= 0) setActive(found);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const searching = event.target === searchField.current;
    const inList = event.target === list.current;
    const highlighted = shown[active];
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose();
    } else if (event.key === 'Tab') {
      const next = nextStop(popup.current, event.shiftKey);
      if (next) {
        event.preventDefault();
        next.focus();
      } else onClose();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      move(active + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      move(active - 1);
    } else if (inList && event.key === 'Home') {
      event.preventDefault();
      move(0);
    } else if (inList && event.key === 'End') {
      event.preventDefault();
      move(shown.length - 1);
    } else if ((searching || inList) && event.key === 'Enter') {
      event.preventDefault();
      if (highlighted) onPick(highlighted.value);
    } else if (inList && event.key === ' ') {
      event.preventDefault();
      if (highlighted) onPick(highlighted.value);
    } else if (inList && event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
      jumpTo(event.key, event.timeStamp);
    }
  };

  const starts = sections.map((_, index) =>
    sections.slice(0, index).reduce((sum, section) => sum + section.options.length, 0),
  );

  return (
    <div
      ref={popup}
      popover="manual"
      onKeyDown={onKeyDown}
      className={cn(
        'fixed inset-auto m-0 flex flex-col overflow-hidden border-line-default bg-bg-surface p-0 text-start text-ink-900 shadow-float',
        'opacity-100 motion-safe:transition-[opacity,translate] motion-safe:duration-150 starting:opacity-0',
        sheet
          ? 'max-w-none rounded-t-lg border-t backdrop:bg-black/50 starting:translate-y-6'
          : 'rounded-md border starting:-translate-y-1',
      )}
    >
      {sheet && (
        <div className="flex shrink-0 items-center justify-between gap-3 px-5 pt-4 pb-2">
          <p className="text-h3">{title}</p>
          <button
            type="button"
            aria-label={t('اقفل')}
            onClick={onClose}
            className="grid size-11 place-items-center rounded-full hover:bg-bg-soft"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>
      )}
      {searchable && (
        <div className="shrink-0 border-b border-line-default p-2">
          <div className="flex h-11 items-center gap-2 rounded-sm bg-bg-soft px-3 focus-within:ring-2 focus-within:ring-brand-600">
            <Search className="size-[18px] shrink-0 text-ink-600" aria-hidden />
            <input
              ref={searchField}
              type="text"
              role="combobox"
              aria-label={t('ابحث')}
              aria-expanded
              aria-controls={id}
              aria-autocomplete="list"
              aria-activedescendant={activeId}
              autoComplete="off"
              dir={query ? 'auto' : undefined}
              placeholder={searchPlaceholder ?? t('ابحث')}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              className="h-full min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-ink-600"
            />
          </div>
        </div>
      )}
      <div
        ref={list}
        id={id}
        role="listbox"
        aria-label={title}
        aria-activedescendant={activeId}
        tabIndex={-1}
        className={cn(
          'min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5 outline-none',
          sheet && 'px-3 pb-6',
        )}
      >
        {sections.map((section, sectionIndex) => {
          const rows = section.options.map((option, position) => {
            const index = (starts[sectionIndex] ?? 0) + position;
            return (
              <OptionRow
                key={option.value}
                id={optionId(index)}
                option={option}
                selected={option.value === value}
                active={index === active}
                onHover={() => setActive(index)}
                onPick={() => onPick(option.value)}
              />
            );
          });
          return section.label ? (
            <div key={section.label} role="group" aria-label={section.label}>
              <p aria-hidden className="px-3 pt-3 pb-1 text-caption-medium text-ink-600">
                {section.label}
              </p>
              {rows}
            </div>
          ) : (
            <Fragment key="main">{rows}</Fragment>
          );
        })}
      </div>
      {shown.length === 0 && (
        <div className="shrink-0 px-4 pb-4 text-center text-caption text-ink-600" role="status">
          {empty?.(query.trim()) ?? t('مفيش نتايج.')}
        </div>
      )}
    </div>
  );
}

interface OptionRowProps {
  id: string;
  option: SelectOption;
  selected: boolean;
  active: boolean;
  onHover: () => void;
  onPick: () => void;
}

function OptionRow({ id, option, selected, active, onHover, onPick }: OptionRowProps) {
  return (
    <div
      id={id}
      role="option"
      aria-selected={selected}
      data-value={option.value}
      onMouseDown={(event) => event.preventDefault()}
      onMouseMove={onHover}
      onClick={onPick}
      className={cn(
        'flex min-h-11 cursor-pointer items-center gap-3 rounded-sm px-3 py-2',
        selected ? 'bg-brand-50 text-brand-700' : active && 'bg-bg-soft',
        active && 'ring-1 ring-inset ring-brand-600/40',
      )}
    >
      <span className="min-w-0 flex-1">
        <span
          dir="auto"
          className={cn('block text-start', selected ? 'text-body-strong' : 'text-body')}
        >
          {option.label}
        </span>
        {option.detail && (
          <span className="block text-caption text-ink-600">
            <bdi>{option.detail}</bdi>
          </span>
        )}
      </span>
      {option.hint && (
        <span className="tabular shrink-0 text-caption-medium text-ink-600">{option.hint}</span>
      )}
      {selected && <Check className="size-[18px] shrink-0" aria-hidden />}
    </div>
  );
}
