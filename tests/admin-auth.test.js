import { describe, expect, test } from 'vitest';
import { createRateLimiter, signSession, verifySession } from '../admin/server/auth.js';

describe('sesi admin', () => {
  test('token berlaku sampai kedaluwarsa', () => {
    const token = signSession(1000, 'rahasia');
    expect(verifySession(token, 'rahasia', 999)).toBe(true);
    expect(verifySession(token, 'rahasia', 1001)).toBe(false);
    expect(verifySession(token, 'salah', 999)).toBe(false);
    expect(verifySession(undefined, 'rahasia', 999)).toBe(false);
  });

  test('rate limit menolak percobaan keenam dalam satu menit', () => {
    const limiter = createRateLimiter({ max: 5, windowMs: 60000 });
    for (let i = 0; i < 5; i += 1) expect(limiter.check('ip', 1000)).toBe(true);
    expect(limiter.check('ip', 1000)).toBe(false);
    expect(limiter.check('ip', 62000)).toBe(true);
  });
});
