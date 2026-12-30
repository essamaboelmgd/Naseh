import { fireEvent, screen } from '@testing-library/react';

/** Opens one of the app's dropdowns and picks an option by its text. */
export function choose(field: HTMLElement, option: string | RegExp): void {
  fireEvent.click(field);
  fireEvent.click(screen.getByRole('option', { name: option }));
}
