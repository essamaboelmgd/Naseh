import { expect, it } from 'vitest';
import { withRecordedAccount } from './recorded-account';

const active = [{ id: 'a', name: 'كاش' }];

it('keeps the archived account an entry was recorded on', () => {
  expect(withRecordedAccount(active, { id: 'b', name: 'بنك' })).toEqual([
    { value: 'b', label: 'بنك (مؤرشف)' },
    { value: 'a', label: 'كاش' },
  ]);
});

it('adds nothing for an active account or none', () => {
  const only = [{ value: 'a', label: 'كاش' }];
  expect(withRecordedAccount(active, { id: 'a', name: 'كاش' })).toEqual(only);
  expect(withRecordedAccount(active, null)).toEqual(only);
});
