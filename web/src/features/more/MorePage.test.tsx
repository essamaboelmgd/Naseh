import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { TourContext } from '@/features/tour/tour-context';
import { MorePage } from './MorePage';

vi.mock('@/features/auth/session-hooks', () => ({
  useMe: () => ({ data: { user: { role: 'USER' } } }),
  useSignOut: () => vi.fn(),
}));

describe('MorePage', () => {
  it('starts the tour and names itself as the place to return to', () => {
    const start = vi.fn();
    render(
      <MemoryRouter>
        <TourContext.Provider value={start}>
          <MorePage />
        </TourContext.Provider>
      </MemoryRouter>,
    );
    const button = screen.getByRole('button', { name: 'جولة ناصح' });
    expect(button).toHaveAttribute('data-tour-return', 'more');
    fireEvent.click(button);
    expect(start).toHaveBeenCalledWith('more');
  });
});
