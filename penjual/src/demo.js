// Data contoh untuk dashboard penjual versi demo (GitHub Pages).
// Tidak ada koneksi ke Supabase di mode ini.
export const demoStall = {
  id: 'A',
  name: 'Kantin A',
  category: 'Nasi & mi',
  tagline: 'Makanan rumahan favorit',
  emoji: '🍛',
  color: '#D9470F',
  hours: '07.00–16.00',
};

export const demoProfile = {
  role: 'penjual',
  displayName: 'Demo Penjual',
  stallId: 'A',
  email: 'demo@sukantin.local',
};

export const demoMenu = [
  { id: 'A01', name: 'Nasi Goreng Spesial', price: 15000, emoji: '🍳', type: 'makanan', available: true },
  { id: 'A02', name: 'Nasi Ayam Geprek', price: 12000, emoji: '🍗', type: 'makanan', available: true },
  { id: 'A03', name: 'Mie Goreng', price: 10000, emoji: '🍜', type: 'makanan', available: true },
  { id: 'A07', name: 'Es Teh Manis', price: 5000, emoji: '🧋', type: 'minuman', available: true },
];

const menuById = new Map(demoMenu.map((item) => [item.id, item]));
const minutesAgo = (minutes) => new Date(Date.now() - minutes * 60000).toISOString();

const line = (menuId, qty, note = '') => {
  const item = menuById.get(menuId);
  return { key: `${menuId}-${qty}-${note}`, menuId, name: item.name, price: item.price, qty, note, emoji: item.emoji };
};

const order = ({ id, code, status, paymentMethod, paymentStatus, lines, table = null, note = '', minutes, cancellationReason = '' }) => ({
  id,
  code,
  stallId: 'A',
  status,
  paymentMethod,
  paymentStatus,
  total: lines.reduce((sum, entry) => sum + entry.price * entry.qty, 0),
  lines,
  table,
  note,
  createdAt: minutesAgo(minutes),
  history: [],
  cancellationReason,
});

export const demoOrders = [
  order({ id: 'demo-1', code: 'SUKA-D0001', status: 'MENUNGGU_PERSETUJUAN', paymentMethod: 'QRIS', paymentStatus: 'BELUM_LUNAS', lines: [line('A01', 2, 'Sambal dipisah'), line('A07', 1)], table: 4, note: 'Tolong dibungkus', minutes: 3 }),
  order({ id: 'demo-2', code: 'SUKA-D0002', status: 'DITERIMA', paymentMethod: 'TUNAI', paymentStatus: 'BELUM_LUNAS', lines: [line('A02', 1)], minutes: 9 }),
  order({ id: 'demo-3', code: 'SUKA-D0003', status: 'DIPROSES', paymentMethod: 'QRIS', paymentStatus: 'LUNAS', lines: [line('A03', 1), line('A07', 2)], table: 7, minutes: 18 }),
  order({ id: 'demo-4', code: 'SUKA-D0004', status: 'SIAP', paymentMethod: 'TRANSFER_VA', paymentStatus: 'LUNAS', lines: [line('A01', 1)], table: 2, minutes: 27 }),
  order({ id: 'demo-5', code: 'SUKA-D0005', status: 'SELESAI', paymentMethod: 'QRIS', paymentStatus: 'LUNAS', lines: [line('A02', 2), line('A07', 1)], table: 5, minutes: 75 }),
  order({ id: 'demo-6', code: 'SUKA-D0006', status: 'DIBATALKAN', paymentMethod: 'QRIS', paymentStatus: 'BELUM_LUNAS', lines: [line('A03', 1)], minutes: 120, cancellationReason: 'Stok habis' }),
];

export const demoMenuIndex = Object.fromEntries(demoMenu.map((item) => [item.id, item]));
