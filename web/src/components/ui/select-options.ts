import { foldText } from '@/lib/fold-text';

export interface SelectOption {
  value: string;
  label: string;
  /** A second line under the label. */
  detail?: string | undefined;
  /** A short value at the end of the row, such as a price. */
  hint?: string | undefined;
}

export interface SelectGroup {
  label: string;
  options: readonly SelectOption[];
}

export type SelectSearch = (options: readonly SelectOption[], typed: string) => SelectOption[];

/** What a change handler receives, shaped like the browser's own event. */
export interface SelectChange {
  target: { value: string };
}

export const SEARCH_FROM = 9;

export const searchOptions: SelectSearch = (options, typed) => {
  const query = foldText(typed);
  return options.filter((option) =>
    foldText(`${option.label} ${option.detail ?? ''}`).includes(query),
  );
};

/** The next option whose label starts with what was typed, as in the browser's own list. */
export function typeAhead(options: readonly SelectOption[], typed: string, from: number): number {
  const query = foldText(typed);
  if (!query) return -1;
  const order = options.map((_, step) => (from + step) % options.length);
  return order.find((index) => foldText(options[index]?.label ?? '').startsWith(query)) ?? -1;
}
