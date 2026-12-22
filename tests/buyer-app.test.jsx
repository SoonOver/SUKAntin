import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { App } from '../src/main.jsx';
import { fetchOrders, loadCatalog, startMidtransPayment, subscribeCatalog } from '../src/backend.js';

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
  subscribeCatalog: vi.fn(() => () => {}),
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
  vi.clearAllMocks();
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

  test('release tidak menawarkan simulasi saat gateway belum dikonfigurasi', async () => {
    startMidtransPayment.mockResolvedValueOnce({ configured: false, mode: 'demo' });
    const user = await openOrderDetail();
    await user.click(screen.getByRole('button', { name: /Lanjutkan pembayaran/ }));
    expect(await screen.findByText(/Pembayaran digital belum tersedia/, { selector: 'b' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Saya sudah bayar/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/Pembayaran simulasi/)).not.toBeInTheDocument();
  });
});

describe('katalog realtime', () => {
  test('perubahan katalog dari realtime memuat ulang data', async () => {
    loadCatalog.mockResolvedValue({
      stalls: [{ id: 'A', name: 'Kantin A', category: 'Nasi', rating: 5, queue: 1, estimate: 10, color: '#D9470F', emoji: '🍛' }],
      items: [{ id: 'A01', stall: 'A', name: 'Nasi Goreng Spesial', price: 15000, prepMinutes: 10, available: true, emoji: '🍳', type: 'makanan' }],
    });
    render(<App />);
    await waitFor(() => expect(loadCatalog).toHaveBeenCalledTimes(1));
    const onChange = subscribeCatalog.mock.calls[0][0];
    onChange({ eventType: 'UPDATE', table: 'menu_items' });
    await waitFor(() => expect(loadCatalog).toHaveBeenCalledTimes(2));
  });
});

describe('teks mode release', () => {
  test('menyembunyikan tombol simulasi scan', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: /Scan meja/ }));
    expect(screen.queryByRole('button', { name: /Coba simulasi scan Meja 10/ })).not.toBeInTheDocument();
  });

  test('memakai label reset data lokal, bukan demo', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Profil' }));
    expect(screen.getByRole('button', { name: /Reset data lokal/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Reset data demo/ })).not.toBeInTheDocument();
  });

  test('tidak menyebut demo di bantuan notifikasi', async () => {
    const user = userEvent.setup();
    render(<App />);
    const nav = screen.getByRole('navigation', { name: 'Navigasi utama' });
    await user.click(within(nav).getByRole('button', { name: /Pesanan/ }));
    await user.click(screen.getByRole('button', { name: 'Notifikasi' }));
    expect(screen.queryByText(/Di demo ini/)).not.toBeInTheDocument();
  });
});
