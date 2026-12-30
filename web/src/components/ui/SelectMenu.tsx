import { useCallback, useId, useRef, useState, type ReactNode } from 'react';
import { SelectPopup } from './SelectPopup';
import {
  SEARCH_FROM,
  type SelectChange,
  type SelectGroup,
  type SelectOption,
  type SelectSearch,
} from './select-options';

export interface SelectMenuProps {
  /** Names the open list, and the button too when it has no visible label. */
  title: string;
  id?: string | undefined;
  /** Set when a visible label is tied to the button through `id`. */
  labelled?: boolean;
  name?: string | undefined;
  value?: string | undefined;
  defaultValue?: string | undefined;
  options: readonly SelectOption[];
  groups?: readonly SelectGroup[] | undefined;
  onChange?: ((event: SelectChange) => void) | undefined;
  disabled?: boolean | undefined;
  required?: boolean | undefined;
  describedBy?: string | undefined;
  invalid?: boolean | undefined;
  searchable?: boolean | undefined;
  search?: SelectSearch | undefined;
  searchPlaceholder?: string | undefined;
  empty?: ((typed: string) => ReactNode) | undefined;
  className: string;
  /** What the closed button shows, given the chosen option. */
  children: (chosen: SelectOption | undefined) => ReactNode;
}

/** Naseh's own dropdown, used everywhere in place of the browser's list. */
export function SelectMenu({
  title,
  id,
  labelled = false,
  name,
  value,
  defaultValue,
  options,
  groups = [],
  onChange,
  disabled,
  required,
  describedBy,
  invalid,
  searchable,
  search,
  searchPlaceholder,
  empty,
  className,
  children,
}: SelectMenuProps) {
  const listId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [own, setOwn] = useState(defaultValue ?? options[0]?.value ?? '');
  const current = value ?? own;
  const all = [...options, ...groups.flatMap((group) => group.options)];

  const close = useCallback(() => {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }, []);

  return (
    <>
      <button
        ref={trigger}
        id={id}
        name={name}
        type="button"
        role="combobox"
        aria-label={labelled ? undefined : title}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        aria-required={required || undefined}
        disabled={disabled}
        data-value={current}
        className={className}
        onClick={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
          event.preventDefault();
          setOpen(true);
        }}
      >
        {children(all.find((option) => option.value === current))}
      </button>
      {name && <input type="hidden" name={name} value={current} />}
      {open && (
        <SelectPopup
          id={listId}
          title={title}
          trigger={trigger}
          value={current}
          options={options}
          groups={groups}
          searchable={searchable ?? all.length >= SEARCH_FROM}
          search={search}
          searchPlaceholder={searchPlaceholder}
          empty={empty}
          onClose={close}
          onPick={(picked) => {
            setOwn(picked);
            close();
            if (picked !== current) onChange?.({ target: { value: picked } });
          }}
        />
      )}
    </>
  );
}
