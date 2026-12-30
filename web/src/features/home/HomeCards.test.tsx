import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { aGoal } from '@/features/goals/goal-fixtures';
import { GoalsCard } from './GoalsCard';

describe('GoalsCard', () => {
  it('lists the goals with a link to each', () => {
    render(
      <MemoryRouter>
        <GoalsCard goals={[aGoal(), aGoal({ id: 'goal-2', name: 'مقدم عربية' })]} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'مقدم عربية' })).toHaveAttribute(
      'href',
      '/goals/goal-2',
    );
  });

  it('invites the first goal when there are none', () => {
    render(
      <MemoryRouter>
        <GoalsCard goals={[]} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'ضيف هدف' })).toHaveAttribute('href', '/goals');
  });
});
