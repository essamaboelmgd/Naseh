import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { choose } from '@/test/choose';
import { Select } from './Field';

const months = ['يناير', 'فبراير', 'مارس'].map((label, index) => ({
  value: String(index + 1),
  label,
}));
const cities = [
  'القاهرة',
  'الجيزة',
  'أسوان',
  'الأقصر',
  'سوهاج',
  'قنا',
  'المنيا',
  'الفيوم',
  'مطروح',
];

const field = () => screen.getByRole('combobox', { name: 'الشهر' });

describe('Select', () => {
  it('opens, picks and gives the focus back to the field', () => {
    const onChange = vi.fn();
    render(<Select label="الشهر" value="1" options={months} onChange={onChange} />);
    expect(field()).toHaveTextContent('يناير');
    choose(field(), 'مارس');
    expect(onChange).toHaveBeenCalledWith({ target: { value: '3' } });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(field()).toHaveFocus();
  });

  it('does not report the choice that was already there', () => {
    const onChange = vi.fn();
    render(<Select label="الشهر" value="1" options={months} onChange={onChange} />);
    choose(field(), 'يناير');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('works from the keyboard, with arrows and with the first letter', () => {
    const onChange = vi.fn();
    render(<Select label="الشهر" value="1" options={months} onChange={onChange} />);
    fireEvent.keyDown(field(), { key: 'ArrowDown' });
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'ArrowDown' });
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Enter' });
    expect(onChange).toHaveBeenLastCalledWith({ target: { value: '2' } });
    fireEvent.click(field());
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'م' });
    fireEvent.keyDown(screen.getByRole('listbox'), { key: ' ' });
    expect(onChange).toHaveBeenLastCalledWith({ target: { value: '3' } });
  });

  it('closes on Escape without closing the dialog around it, and on a press outside', () => {
    const outer = vi.fn();
    const pressed = vi.fn();
    render(
      <div onKeyDown={outer} onClick={pressed}>
        <Select label="الشهر" value="1" options={months} />
      </div>,
    );
    fireEvent.click(field());
    outer.mockClear();
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(outer).not.toHaveBeenCalled();
    fireEvent.click(field());
    pressed.mockClear();
    fireEvent.pointerDown(field());
    fireEvent.click(field(), { detail: 1 });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(pressed).not.toHaveBeenCalled();
  });

  it('stops a late click after an outside tap, and only that one', () => {
    vi.useFakeTimers();
    const pressed = vi.fn();
    render(
      <>
        <Select label="الشهر" value="1" options={months} />
        <button onClick={pressed}>احفظ</button>
      </>,
    );
    const save = screen.getByRole('button', { name: 'احفظ' });
    fireEvent.click(field());
    fireEvent.pointerDown(save);
    fireEvent.pointerUp(save);
    vi.advanceTimersByTime(300);
    fireEvent.click(save, { detail: 1 });
    expect(pressed).not.toHaveBeenCalled();
    fireEvent.click(save, { detail: 1 });
    expect(pressed).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('reaches a button inside the list with Tab, and closes after the last one', () => {
    render(
      <Select
        label="الشهر"
        value=""
        options={[]}
        searchable
        empty={() => <button>جرّب تاني</button>}
      />,
    );
    fireEvent.click(field());
    const search = screen.getByRole('combobox', { name: 'ابحث' });
    search.focus();
    fireEvent.keyDown(search, { key: 'Tab' });
    const retry = screen.getByRole('button', { name: 'جرّب تاني' });
    expect(retry).toHaveFocus();
    fireEvent.keyDown(retry, { key: 'Tab' });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('offers a search in long lists, whatever way the letters are written', () => {
    render(
      <Select
        label="الشهر"
        value=""
        placeholder="اختار"
        options={cities.map((city) => ({ value: city, label: city }))}
      />,
    );
    expect(field()).toHaveTextContent('اختار');
    fireEvent.click(field());
    const search = screen.getByRole('combobox', { name: 'ابحث' });
    fireEvent.change(search, { target: { value: 'اسوان' } });
    expect(screen.getAllByRole('option')).toHaveLength(1);
    fireEvent.change(search, { target: { value: 'لندن' } });
    expect(screen.getByRole('status')).toHaveTextContent('مفيش نتايج');
  });

  it('keeps its own value and sends it with the form when nobody controls it', () => {
    const { container } = render(
      <Select label="الشهر" name="month" defaultValue="2" options={months} />,
    );
    choose(field(), 'مارس');
    expect(container.querySelector('input[name="month"]')).toHaveValue('3');
  });

  it('does not open while disabled', () => {
    render(<Select label="الشهر" value="1" options={months} disabled />);
    fireEvent.click(field());
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });
});
