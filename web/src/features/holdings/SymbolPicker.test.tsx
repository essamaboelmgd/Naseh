import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { PricePoint } from '@/lib/api/client';
import { SymbolPicker } from './SymbolPicker';
import { searchSymbols } from './symbol-search';

const share = (symbol: string, name: string, price: number) =>
  ({ kind: 'STOCK', symbol, name, price, asOf: '2026-12-30T12:30:00.000Z' }) as PricePoint;

const shares = [
  share('COMI', 'البنك التجاري الدولي', 12742),
  share('ORAS', 'اوراسكوم كونستراكشون', 72866),
  share('TMGH', 'طلعت مصطفى', 8624),
];

vi.mock('./hooks', () => ({ usePrices: () => ({ data: { prices: shares } }) }));

function Host({ onPick }: { onPick: (price: PricePoint) => void }) {
  const [value, setValue] = useState('');
  return (
    <SymbolPicker
      kind="STOCK"
      label="رمز السهم"
      value={value}
      onType={setValue}
      onPick={(price) => {
        setValue(price.symbol);
        onPick(price);
      }}
    />
  );
}

describe('searchSymbols', () => {
  it('finds a share by symbol, by name and by another spelling', () => {
    expect(searchSymbols(shares, 'com').map((item) => item.symbol)).toEqual(['COMI']);
    expect(searchSymbols(shares, 'التجاري').map((item) => item.symbol)).toEqual(['COMI']);
    expect(searchSymbols(shares, 'أوراسكوم').map((item) => item.symbol)).toEqual(['ORAS']);
    expect(searchSymbols(shares, 'zzz')).toEqual([]);
    expect(searchSymbols(shares, 'ا', 1)).toHaveLength(1);
  });

  it('puts the exact symbol before names that contain it', () => {
    const items = [share('AB', 'مجموعة T', 1), share('T', 'x', 1)];
    expect(searchSymbols(items, 't')[0]?.symbol).toBe('T');
  });
});

describe('SymbolPicker', () => {
  it('picks with a click and then shows the last close', () => {
    const onPick = vi.fn();
    render(<Host onPick={onPick} />);
    const field = screen.getByRole('combobox', { name: 'رمز السهم' });
    fireEvent.focus(field);
    fireEvent.change(field, { target: { value: 'التجاري' } });
    fireEvent.click(screen.getByRole('option', { name: /COMI/ }));

    expect(onPick).toHaveBeenCalledWith(shares[0]);
    expect(field).toHaveValue('COMI');
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
    expect(screen.getByText(/آخر إقفال 127\.42/)).toBeInTheDocument();
  });

  it('picks with the arrows and Enter', () => {
    const onPick = vi.fn();
    render(<Host onPick={onPick} />);
    const field = screen.getByRole('combobox');
    fireEvent.focus(field);
    fireEvent.keyDown(field, { key: 'ArrowDown' });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(onPick).toHaveBeenCalledWith(shares[1]);
  });
});
