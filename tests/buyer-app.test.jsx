import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { App } from '../src/main.jsx';
import { fetchOrders } from '../src/backend.js';

vi.mock('../src/backend.js', () => ({
  DEMO_MODE: false,
  clearReceipts: vi.fn(),
  createOrders: vi.fn(async () => ({ group_id: 'g1', orders: [] })),
  ensureSession: vi.fn(async () => ({})),
  fetchOrders: vi.fn(async () => []),
  fetchPayment: vi.fn(async () => null),
  getOrderStatus: vi.fn(async () => null),
  getReceipt: vi.fn(() => null),
  loadCatalog: vi.fn(async () => { throw new Error('offline'); }),
  resetSession: vi.fn(async () => {}),
  saveRating: vi.fn(async () => {}),
  startMidtransPayment: vi.fn(async () => ({ configured: true, redirect_url: 'https://pay.example/x' })),
  subscribeOrders: vi.fn(() => () => {}),
}));

const order = {
  id: 'order-1',
  orderCode: 'SUKA-TST01',
  groupId: 'g1',
  stallId: 'A',
  stallIds: ['A'],
  lines: [{ itemId: 'A01', name: 'Nasi Goreng Spesial', price: 15000, qty: 1, stallId: 'A' }],
  status: 'DITERIMA',
  paymentMethod: 'QRIS',
  paymentStatus: 'BELUM_LUNAS',
  cashPayments: {},
  table: null,
  total: 15000,
  createdAt: Date.now(),
  history: [],
  note: null,
};

const openOrderDetail = async () => {
  localStorage.setItem('sukantin.v2.orders', JSON.stringify([order]));
  fetchOrders.mockResolvedValue([order]);
  const user = userEvent.setup();
  render(<App />);
  const nav = screen.getByRole('navigation', { name: 'Navigasi utama' });
  await user.click(within(nav).getByRole('button', { name: /Pesanan/ }));
  await user.click(screen.getByRole('button', { name: /SUKA-TST01/ }));
  return user;
};

beforeEach(() => {
  fetchOrders.mockResolvedValue([order]);
});

describe('detail pesanan', () => {
  test('pesanan digital yang belum lunas bisa dilanjutkan pembayarannya', async () => {
    const user = await openOrderDetail();
    await user.click(screen.getByRole('button', { name: /Lanjutkan pembayaran/ }));
    expect(await screen.findByText(/Halaman pembayaran Midtrans/)).toBeInTheDocument();
  });

  test('mode nyata tidak menampilkan form pembatalan demo', async () => {
    await openOrderDetail();
    expect(screen.queryByRole('button', { name: /Ajukan pembatalan pesanan/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Hubungi kantin/ })).toBeInTheDocument();
  });
});
