import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { GuestLocale } from '@/lib/i18n/useTranslation';
import { setUiLocale } from '@/lib/i18n/ui-text';
import { DayStrip, RecurringHero } from './RecurringPhone';

afterEach(() => setUiLocale('ar'));

describe('RecurringPhone', () => {
  it('shows short English weekdays over each date number', () => {
    setUiLocale('en');
    render(
      <GuestLocale.Provider value="en">
        <DayStrip calendar={undefined} />
      </GuestLocale.Provider>,
    );

    const days = screen.getAllByRole('listitem');
    expect(days).toHaveLength(7);
    expect(days.map((day) => day.firstElementChild?.textContent)).toEqual(
      expect.arrayContaining(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']),
    );
    expect(days.every((day) => /^\d+$/.test(day.children[1]?.textContent ?? ''))).toBe(true);
  });

  it('uses a due-soon count and keeps spaces in the paid amount sentence', () => {
    setUiLocale('en');
    render(
      <GuestLocale.Provider value="en">
        <RecurringHero monthly={185_000} paid={0} month="December" soon={1} />
      </GuestLocale.Provider>,
    );

    expect(screen.getByText('1 due soon')).toBeInTheDocument();
    expect(screen.getByText('Paid 0 of 1,850')).toBeInTheDocument();
  });
});
