import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { CodeInput } from './CodeInput';

function Harness({ onComplete }: { onComplete?: (code: string) => void }) {
  const [code, setCode] = useState('');
  return (
    <CodeInput
      label="كود الدخول"
      value={code}
      onChange={(next) => {
        setCode(next);
        if (next.length === 6) onComplete?.(next);
      }}
    />
  );
}

const boxes = () => screen.getAllByRole('textbox');

describe('CodeInput', () => {
  it('moves forward as digits are typed', async () => {
    const onComplete = vi.fn();
    render(<Harness onComplete={onComplete} />);
    await userEvent.click(boxes()[0]!);
    await userEvent.keyboard('123456');
    expect(
      boxes()
        .map((box) => (box as HTMLInputElement).value)
        .join(''),
    ).toBe('123456');
    expect(onComplete).toHaveBeenCalledWith('123456');
  });

  it('ignores letters', async () => {
    render(<Harness />);
    await userEvent.click(boxes()[0]!);
    await userEvent.keyboard('a1b');
    expect((boxes()[0] as HTMLInputElement).value).toBe('1');
    expect((boxes()[1] as HTMLInputElement).value).toBe('');
  });

  it('fills every box from a pasted code', async () => {
    const onComplete = vi.fn();
    render(<Harness onComplete={onComplete} />);
    await userEvent.click(boxes()[0]!);
    await userEvent.paste('كودك 654321');
    expect(onComplete).toHaveBeenCalledWith('654321');
  });

  it('deletes backwards with backspace', async () => {
    render(<Harness />);
    await userEvent.click(boxes()[0]!);
    await userEvent.keyboard('12{Backspace}{Backspace}');
    expect(boxes().every((box) => (box as HTMLInputElement).value === '')).toBe(true);
  });
});
