import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { HealthScore } from '@/lib/api/client';
import { GuestLocale } from '@/lib/i18n/useTranslation';
import { HealthCard } from './HealthGauge';

const health: HealthScore = {
  score: 80,
  label: 'EXCELLENT',
  labelText: 'Excellent',
  previousScore: 80,
  delta: null,
  period: { start: '2026-12-01', end: '2026-12-31' },
  components: [],
  nextStep: null,
};

describe('HealthCard', () => {
  it('keeps the English score before its denominator and label', () => {
    render(
      <GuestLocale.Provider value="en">
        <HealthCard health={health} />
      </GuestLocale.Provider>,
    );

    const line = screen.getByText('/ 100').closest('p')?.textContent ?? '';
    expect(line.indexOf('80')).toBeLessThan(line.indexOf('/ 100'));
    expect(line.indexOf('/ 100')).toBeLessThan(line.indexOf('Excellent'));
    expect(screen.getByText('/ 100').parentElement).toHaveAttribute('dir', 'ltr');
  });
});
