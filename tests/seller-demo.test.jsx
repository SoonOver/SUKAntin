import { render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { App } from '../penjual/src/main.jsx';

vi.mock('../penjual/src/backend.js', () => ({
  DEMO_MODE: true,
  fetchMenuIndex: vi.fn(async () => ({})),
  fetchStall: vi.fn(async () => null),
  fetchStallMenu: vi.fn(async () => []),
  fetchStallOrders: vi.fn(async () => []),
  fetchTodayOrders: vi.fn(async () => []),
  getSellerSession: vi.fn(async () => null),
  loadSellerProfile: vi.fn(async () => null),
  onSellerAuthChange: vi.fn(() => () => {}),
  sellerUpdateOrder: vi.fn(async () => ({})),
  setMenuAvailability: vi.fn(async () => {}),
  signInSeller: vi.fn(async () => null),
  signOutSeller: vi.fn(async () => {}),
  subscribeStallOrders: vi.fn(() => () => {}),
}));

test('mode demo menampilkan dashboard contoh, bukan layar login', () => {
  render(<App />);
  expect(screen.getByText(/data contoh/i)).toBeInTheDocument();
  expect(screen.queryByLabelText(/Email penjual/)).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Pesanan masuk' })).toBeInTheDocument();
});
