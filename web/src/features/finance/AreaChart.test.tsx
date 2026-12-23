import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AreaChart } from './AreaChart';

describe('AreaChart hover', () => {
  it('shows a tooltip while scrubbing and hides it on exit', () => {
    render(<AreaChart values={[100, 200, 300]} label="Trend" />);
    const chart = screen.getByRole('img', { name: 'Trend' }).parentElement;
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    if (!chart) throw new Error('Chart missing');
    fireEvent.pointerMove(chart, { clientX: 20 });
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    fireEvent.pointerLeave(chart);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });
});
