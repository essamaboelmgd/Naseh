import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ChangeBadge } from './ChangeBadge';

describe('ChangeBadge', () => {
  it('renders nothing without a change', () => {
    const { container } = render(<ChangeBadge bp={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('writes a gain with a plus and a loss with a minus', () => {
    const { rerender } = render(<ChangeBadge bp={422} />);
    expect(screen.getByText('+ 4.22%')).toBeInTheDocument();
    rerender(<ChangeBadge bp={-90} />);
    expect(screen.getByText('− 0.9%')).toBeInTheDocument();
  });
});
