import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Toggle } from './Toggle';

describe('Toggle', () => {
  it('reports the opposite state when pressed', async () => {
    const onChange = vi.fn();
    render(<Toggle label="نبهني" checked={false} onChange={onChange} />);
    await userEvent.click(screen.getByRole('switch', { name: 'نبهني' }));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('exposes its state to assistive tech', () => {
    render(<Toggle label="نبهني" checked onChange={() => undefined} />);
    expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
  });
});
