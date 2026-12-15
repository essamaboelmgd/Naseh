import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SharePreview } from './SharePreview';

const people = [
  { key: 'me', name: 'أنا' },
  { key: 'p1', name: 'أحمد' },
];

describe('SharePreview', () => {
  it('shows each person the share the server worked out, charges included', () => {
    render(
      <SharePreview
        participants={people}
        preview={{
          subtotal: 100_000,
          taxAmount: 14_000,
          serviceAmount: 12_000,
          total: 126_000,
          shares: [
            { key: 'p1', share: 63_001 },
            { key: 'me', share: 62_999 },
          ],
        }}
      />,
    );
    const rows = screen.getAllByRole('listitem');
    expect(within(rows[0]!).getByText('أنا')).toBeInTheDocument();
    expect(rows[0]).toHaveTextContent('629.99');
    expect(rows[1]).toHaveTextContent('630.01');
    expect(screen.getByText('الضريبة')).toBeInTheDocument();
    expect(screen.getByText('الخدمة')).toBeInTheDocument();
    expect(screen.getByText('1,260')).toBeInTheDocument();
  });

  it('shows zeros and no charge rows before the server has answered', () => {
    render(<SharePreview participants={people} preview={undefined} pending />);
    expect(screen.getByLabelText('معاينة الأنصبة')).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByText('الضريبة')).not.toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });
});
