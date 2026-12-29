import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { PasswordInput } from './PasswordInput';

describe('PasswordInput', () => {
  it('starts hidden and keeps the typed value when visibility is toggled', async () => {
    const user = userEvent.setup();
    render(<PasswordInput label="Password" />);

    const input = screen.getByLabelText('Password');
    expect(input).toHaveAttribute('type', 'password');

    const toggle = screen.getByRole('button');
    expect(toggle).toHaveAccessibleName();

    await user.type(input, 'safe-example-123');
    await user.click(toggle);
    expect(input).toHaveAttribute('type', 'text');
    expect(input).toHaveValue('safe-example-123');
    expect(toggle).toHaveAccessibleName();

    await user.click(toggle);
    expect(input).toHaveAttribute('type', 'password');
    expect(input).toHaveValue('safe-example-123');
  });
});
