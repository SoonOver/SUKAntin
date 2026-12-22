import { expect, test } from 'vitest';
import { checkSession } from '../admin/src/lib/api.js';

test('sesi dianggap aktif bila endpoint tidak error', async () => {
  expect(await checkSession(async () => ({ data: { ok: true } }))).toBe(true);
  expect(await checkSession(async () => ({ error: 'UNAUTHORIZED' }))).toBe(false);
});
