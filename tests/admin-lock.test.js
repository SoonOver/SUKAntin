import { expect, test } from 'vitest';
import { withLock } from '../admin/server/lock.js';

test('pekerjaan dengan kunci yang sama berjalan berurutan', async () => {
  const order = [];
  const job = (id) => withLock('A', async () => {
    order.push(`start-${id}`);
    await Promise.resolve();
    order.push(`end-${id}`);
  });
  await Promise.all([job(1), job(2)]);
  expect(order).toEqual(['start-1', 'end-1', 'start-2', 'end-2']);
});

test('kunci berbeda berjalan paralel', async () => {
  const order = [];
  const job = (id, key) => withLock(key, async () => {
    order.push(`start-${id}`);
    await Promise.resolve();
    order.push(`end-${id}`);
  });
  await Promise.all([job(1, 'A'), job(2, 'B')]);
  expect(order).toEqual(['start-1', 'start-2', 'end-1', 'end-2']);
});
