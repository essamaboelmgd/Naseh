import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Person } from '@/lib/api/client';
import { GuestLocale } from '@/lib/i18n/useTranslation';
import { setUiLocale } from '@/lib/i18n/ui-text';
import { PersonPanel } from './PersonPanel';

vi.mock('./hooks', () => ({
  useDebts: () => ({ data: { items: [] } }),
  usePersonStatement: () => ({ data: { currencies: [] }, isError: false, isPending: false }),
}));

const basePerson = {
  id: 'person-1',
  name: 'Dina Adel',
  phone: '+201012345678',
  note: null,
  aliases: [],
  archived: false,
  debtCount: 0,
  balance: { lent: 12345, borrowed: 0, net: 12345, currency: 'EGP', otherCurrencies: [] },
  createdAt: '2026-01-01T00:00:00.000Z',
} satisfies Person;

function renderWhatsApp(locale: 'ar' | 'en', currency: string) {
  setUiLocale(locale);
  render(
    <GuestLocale.Provider value={locale}>
      <MemoryRouter>
        <PersonPanel
          person={{ ...basePerson, balance: { ...basePerson.balance, currency } }}
          slot={0}
        />
      </MemoryRouter>
    </GuestLocale.Provider>,
  );

  const link = screen
    .getAllByRole('link')
    .find((candidate) => candidate.getAttribute('href')?.startsWith('https://wa.me/'));
  if (!link) throw new Error('WhatsApp link was not rendered');

  const href = link.getAttribute('href');
  if (!href) throw new Error('WhatsApp link has no URL');
  const url = new URL(href);
  return { phone: url.pathname.slice(1), text: url.searchParams.get('text') };
}

afterEach(() => setUiLocale('ar'));

describe('PersonPanel WhatsApp reminder', () => {
  it.each([
    {
      locale: 'ar',
      currency: 'EGP',
      text: 'أهلًا Dina، فكّرك بـ 123.45 ج.م اللي ليا عندك. شكرًا!',
    },
    {
      locale: 'en',
      currency: 'EGP',
      text: 'Hi Dina, a reminder about the 123.45 EGP you owe me. Thank you.',
    },
    {
      locale: 'ar',
      currency: 'USD',
      text: 'أهلًا Dina، فكّرك بـ 123.45 $ اللي ليا عندك. شكرًا!',
    },
    {
      locale: 'en',
      currency: 'USD',
      text: 'Hi Dina, a reminder about the 123.45 $ you owe me. Thank you.',
    },
  ] as const)(
    'formats $currency reminder for $locale and preserves the WhatsApp phone number',
    (testCase) => {
      expect(renderWhatsApp(testCase.locale, testCase.currency)).toEqual({
        phone: '201012345678',
        text: testCase.text,
      });
    },
  );
});
