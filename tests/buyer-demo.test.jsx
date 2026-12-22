import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { App } from '../src/main.jsx';

vi.mock('../src/backend.js', () => ({
  DEMO_MODE: true,
  clearReceipts: vi.fn(),
  createOrders: vi.fn(),
  ensureSession: vi.fn(async () => null),
  fetchOrders: vi.fn(async () => []),
  fetchPayment: vi.fn(async () => null),
  getOrderStatus: vi.fn(async () => null),
  getReceipt: vi.fn(() => null),
  loadCatalog: vi.fn(async () => { throw new Error('MODE_DEMO'); }),
  resetSession: vi.fn(async () => {}),
  saveRating: vi.fn(async () => undefined),
  startMidtransPayment: vi.fn(async () => ({ configured: false, mode: 'demo' })),
  subscribeOrders: vi.fn(() => () => {}),
}));

test('mode demo tetap menampilkan simulasi pembayaran', async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.click(await screen.findByRole('button', { name: /Tambah Nasi Goreng Spesial ke keranjang/ }));
  await user.click(await screen.findByRole('button', { name: /Tambah ·/ }));
  const nav = screen.getByRole('navigation', { name: 'Navigasi utama' });
  await user.click(within(nav).getByRole('button', { name: /Keranjang/ }));
  await user.click(await screen.findByRole('button', { name: /Lanjut ke pembayaran/ }));
  await user.click(await screen.findByRole('button', { name: /Lanjutkan pembayaran/ }));
  expect(await screen.findByRole('button', { name: /Saya sudah bayar/ }, { timeout: 10000 })).toBeInTheDocument();
});
