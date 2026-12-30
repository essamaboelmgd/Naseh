import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { GroupPicker } from './GroupPicker';

it('picks a known group, starts a new one, or clears it', () => {
  const onChange = vi.fn();
  render(<GroupPicker groups={['الشغل', 'العيلة']} value="الشغل" onChange={onChange} />);
  const open = () => fireEvent.click(screen.getByRole('combobox', { name: 'المجموعة' }));
  open();
  fireEvent.click(screen.getByRole('option', { name: 'العيلة' }));
  expect(onChange).toHaveBeenLastCalledWith('العيلة');
  open();
  fireEvent.change(screen.getByRole('combobox', { name: 'ابحث' }), { target: { value: 'الجيم' } });
  fireEvent.click(screen.getByRole('option', { name: /الجيم/ }));
  expect(onChange).toHaveBeenLastCalledWith('الجيم');
  open();
  fireEvent.click(screen.getByRole('option', { name: 'من غير مجموعة' }));
  expect(onChange).toHaveBeenLastCalledWith('');
});
