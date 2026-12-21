import { describe, expect, test } from 'vitest';
import { displayOrderTotal } from '../penjual/src/order-utils.js';

describe('displayOrderTotal', () => {
  const lines = [{ price: 15000, qty: 1 }, { price: 5000, qty: 2 }];

  test('memakai total pesanan bila tersedia', () => {
    expect(displayOrderTotal({ total: 20000 }, lines)).toBe(20000);
  });

  test('menghitung dari rincian bila total kosong atau nol', () => {
    expect(displayOrderTotal({ total: 0 }, lines)).toBe(25000);
    expect(displayOrderTotal({}, lines)).toBe(25000);
  });
});
