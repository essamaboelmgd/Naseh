import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import type { Transaction } from '@/lib/api/client';
import { renderWithApi } from '@/test/api';
import { NoteField } from './NoteField';

const transaction = (note: string | null) => ({ id: 't', note, debt: null }) as Transaction;
const box = () => screen.getByRole('textbox', { name: 'ملاحظة' });

it('shows a note changed from the edit dialog', () => {
  const view = renderWithApi(<NoteField transaction={transaction('قديمة')} />);
  view.rerender(<NoteField transaction={transaction('جديدة')} />);
  expect(box()).toHaveValue('جديدة');
});

it('keeps the words being typed when the stored note changes', async () => {
  const view = renderWithApi(<NoteField transaction={transaction(null)} />);
  await userEvent.type(box(), 'بكتب');
  view.rerender(<NoteField transaction={transaction('جديدة')} />);
  expect(box()).toHaveValue('بكتب');
});
