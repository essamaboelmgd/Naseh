import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { GoalCard } from './GoalCard';
import { aGoal } from './goal-fixtures';
import { NearestGoalCard } from './NearestGoalCard';

const inRouter = (node: React.ReactNode) => render(<MemoryRouter>{node}</MemoryRouter>);

describe('GoalCard', () => {
  it('links to the goal and shows the server figures', () => {
    inRouter(<GoalCard goal={aGoal()} />);
    expect(screen.getByRole('link', { name: 'مصيف الساحل' })).toHaveAttribute(
      'href',
      '/goals/goal-1',
    );
    expect(screen.getByText('6,500')).toBeInTheDocument();
    expect(screen.getByText('على الطريق')).toBeInTheDocument();
    expect(screen.getByRole('meter')).toHaveAttribute('aria-valuenow', '81');
  });

  it('says a behind goal is late and in which year it arrives', () => {
    inRouter(<GoalCard goal={aGoal({ status: 'BEHIND', etaDate: '2031-02-10' })} />);
    expect(screen.getByText('محتاج زيادة')).toBeInTheDocument();
    expect(screen.getByText('متأخر · 2031')).toBeInTheDocument();
  });
});

describe('NearestGoalCard', () => {
  it('quotes the remaining amount and how early the plan arrives', () => {
    inRouter(<NearestGoalCard goal={aGoal()} onDeposit={() => undefined} />);
    expect(screen.getByText(/فاضل 1,500/)).toHaveTextContent('قبل ميعادك بـ 5 شهور');
  });

  it('offers the planned monthly amount as a one-tap deposit', async () => {
    const onDeposit = vi.fn();
    inRouter(<NearestGoalCard goal={aGoal()} onDeposit={onDeposit} />);
    await userEvent.click(screen.getByRole('button', { name: 'حط 500 دلوقتي' }));
    expect(onDeposit).toHaveBeenCalledOnce();
  });

  it('falls back to a plain deposit button without a planned amount', () => {
    inRouter(
      <NearestGoalCard
        goal={aGoal({ monthlyContribution: 0, etaDate: null })}
        onDeposit={() => undefined}
      />,
    );
    expect(screen.getByRole('button', { name: 'ضيف فلوس' })).toBeInTheDocument();
  });
});
