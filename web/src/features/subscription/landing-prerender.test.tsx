import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { expect, it, vi } from 'vitest';
import { LandingPlans } from '@/features/landing/LandingPlans';

vi.mock('@/lib/api/client', () => {
  throw new Error('Browser API client imported during prerender');
});

it('prerenders the plans section without importing the browser API client', () => {
  const html = renderToString(
    <MemoryRouter>
      <LandingPlans waitlist />
    </MemoryRouter>,
  );
  expect(html).toContain('id="plans"');
  expect(html).toContain('اسأل ناصح بلا حد');
});
