import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DailyFlowChart } from './DailyFlowChart';

const daily = [
  {
    date: '2026-12-01',
    income: 50000,
    spending: 0,
    dayIncome: 50000,
    daySpending: 0,
    dayNet: 50000,
  },
  {
    date: '2026-12-02',
    income: 50000,
    spending: 4400,
    dayIncome: 0,
    daySpending: 4400,
    dayNet: -4400,
  },
];

describe('DailyFlowChart', () => {
  it('reads out the last day first and follows the keyboard', () => {
    render(<DailyFlowChart daily={daily} currency="EGP" />);
    const readout = screen.getByTestId('daily-flow-readout');
    expect(screen.getByRole('slider')).toContainElement(readout);
    expect(readout).toHaveTextContent('44');
    expect(readout).toHaveTextContent('− 44');
    const slider = screen.getByRole('slider');
    expect(slider).toHaveAttribute('aria-valuenow', '2');
    fireEvent.keyDown(slider, { key: 'ArrowLeft' });
    expect(slider).toHaveAttribute('aria-valuenow', '1');
    expect(readout).toHaveTextContent('+ 500');
  });

  it('draws time left to right', () => {
    render(<DailyFlowChart daily={daily} currency="EGP" />);
    expect(screen.getByRole('slider')).toHaveAttribute('dir', 'ltr');
  });

  it('renders nothing without data', () => {
    const { container } = render(<DailyFlowChart daily={[]} currency="EGP" />);
    expect(container).toBeEmptyDOMElement();
  });
});
