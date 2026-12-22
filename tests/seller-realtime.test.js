import { expect, test } from 'vitest';
import { realtimeFilterValue } from '../penjual/src/backend.js';

test('nilai filter realtime dikutip hanya bila perlu', () => {
  expect(realtimeFilterValue('A')).toBe('A');
  expect(realtimeFilterValue('kantin-a')).toBe('kantin-a');
  expect(realtimeFilterValue('a b')).toBe('"a b"');
  expect(realtimeFilterValue('a"b')).toBe('"a\\"b"');
});
