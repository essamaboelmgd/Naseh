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
      label="السهم"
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
  const openList = () => {
    const field = screen.getByRole('combobox', { name: 'السهم' });
    fireEvent.click(field);
    return { field, search: screen.getByRole('combobox', { name: 'ابحث' }) };
  };

  it('offers only symbols the server takes', () => {
    render(<Host onPick={vi.fn()} />);
    const { search } = openList();
    fireEvent.change(search, { target: { value: 'commercialbank' } });
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
    fireEvent.change(search, { target: { value: 'newco' } });
    expect(screen.getByRole('option', { name: /NEWCO/ })).toBeInTheDocument();
  });

  it('lists every share before anything is typed', () => {
    render(<Host onPick={vi.fn()} />);
    openList();
    expect(screen.getAllByRole('option')).toHaveLength(shares.length);
  });

  it('searches, picks with a click and then shows the last close', () => {
    const onPick = vi.fn();
    render(<Host onPick={onPick} />);
    const { field, search } = openList();
    fireEvent.change(search, { target: { value: 'التجاري' } });
    expect(screen.getAllByRole('option')).toHaveLength(1);
    fireEvent.click(screen.getByRole('option', { name: /COMI/ }));

    expect(onPick).toHaveBeenCalledWith(shares[0]);
    expect(field).toHaveTextContent('البنك التجاري الدولي');
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
    expect(screen.getByText(/آخر إقفال 127\.42/)).toBeInTheDocument();
  });

  it('picks with the arrows and Enter', () => {
    const onPick = vi.fn();
    render(<Host onPick={onPick} />);
    const { search } = openList();
    fireEvent.change(search, { target: { value: 'م' } });
    fireEvent.keyDown(search, { key: 'ArrowDown' });
    fireEvent.keyDown(search, { key: 'Enter' });
    expect(onPick).toHaveBeenCalledTimes(1);
  });

  it('still accepts a symbol that is not in the list', () => {
    const onPick = vi.fn();
    render(<Host onPick={onPick} />);
    const { field, search } = openList();
    fireEvent.change(search, { target: { value: 'newco' } });
    fireEvent.click(screen.getByRole('option', { name: /NEWCO/ }));
    expect(field).toHaveTextContent('NEWCO');
    expect(onPick).not.toHaveBeenCalled();
  });
});
