export const stalls = [
  {
    id: 'A',
    name: 'Kantin A',
    category: 'Nasi & mi',
    tagline: 'Makanan rumahan favorit',
    rating: 5.0,
    queue: 5,
    estimate: 18,
    color: '#D9470F',
    image: '/images/stall-nasi.jpg',
    emoji: '🍛',
    hours: '07.00–16.00',
  },
  {
    id: 'B',
    name: 'Kantin B',
    category: 'Aneka minuman',
    tagline: 'Segarkan harimu',
    rating: 4.8,
    queue: 3,
    estimate: 10,
    color: '#457845',
    image: '/images/stall-drinks.jpg',
    emoji: '🧋',
    hours: '08.00–17.00',
  },
  {
    id: 'C',
    name: 'Kantin C',
    category: 'Bakso, mi ayam & soto',
    tagline: 'Hangat dan mengenyangkan',
    rating: null,
    queue: 5,
    estimate: 20,
    color: '#A86A35',
    image: '/images/stall-soup.jpg',
    emoji: '🍜',
    hours: '07.00–16.00',
  },
  {
    id: 'D',
    name: 'Kantin D',
    category: 'Aneka camilan',
    tagline: 'Teman istirahatmu',
    rating: null,
    queue: 3,
    estimate: 12,
    color: '#8056A3',
    image: '/images/stall-snacks.jpg',
    emoji: '🥟',
    hours: '09.00–17.00',
  },
];

export const menuItems = [
  { id: 'A01', stall: 'A', name: 'Nasi Goreng Spesial', description: 'Nasi goreng dengan telur, ayam suwir, dan sayuran segar.', price: 15000, prepMinutes: 10, available: true, emoji: '🍳', image: '/images/stall-nasi.jpg', type: 'makanan', popular: true },
  { id: 'A02', stall: 'A', name: 'Nasi Ayam Geprek', description: 'Ayam goreng dengan sambal pedas khas.', price: 12000, prepMinutes: 5, available: true, emoji: '🍗', image: '/images/hero-geprek.jpg', type: 'makanan', popular: true },
  { id: 'A03', stall: 'A', name: 'Mie Goreng', description: 'Mie kuning dengan bumbu khas dan sayuran.', price: 10000, prepMinutes: 8, available: true, emoji: '🍜', image: '/images/stall-nasi.jpg', type: 'makanan' },
  { id: 'A04', stall: 'A', name: 'Mie Rebus', description: 'Mie kuah hangat dengan telur dan sayuran.', price: 10000, prepMinutes: 7, available: true, emoji: '🥣', image: '/images/stall-nasi.jpg', type: 'makanan' },
  { id: 'A05', stall: 'A', name: 'Magelangan', description: 'Nasi goreng dan mie dalam satu porsi.', price: 15000, prepMinutes: 9, available: true, emoji: '🍛', image: '/images/stall-nasi.jpg', type: 'makanan' },
  { id: 'A06', stall: 'A', name: 'Capcay Sayur', description: 'Tumis aneka sayuran dengan saus gurih.', price: 13000, prepMinutes: 8, available: true, emoji: '🥦', image: '/images/stall-nasi.jpg', type: 'makanan' },
  { id: 'A07', stall: 'A', name: 'Es Teh Manis', description: 'Teh manis segar dan dingin.', price: 5000, prepMinutes: 3, available: true, emoji: '🧋', image: '/images/stall-drinks.jpg', type: 'minuman', popular: true },
  { id: 'B01', stall: 'B', name: 'Es Teh Manis', description: 'Teh manis segar dan dingin.', price: 5000, prepMinutes: 3, available: true, emoji: '🧋', image: '/images/stall-drinks.jpg', type: 'minuman', popular: true },
  { id: 'B02', stall: 'B', name: 'Es Jeruk', description: 'Perasan jeruk segar dengan es.', price: 7000, prepMinutes: 4, available: true, emoji: '🍊', image: '/images/stall-drinks.jpg', type: 'minuman' },
  { id: 'B03', stall: 'B', name: 'Es Kopi Susu', description: 'Kopi susu dingin yang lembut.', price: 10000, prepMinutes: 5, available: true, emoji: '☕', image: '/images/stall-drinks.jpg', type: 'minuman', popular: true },
  { id: 'B04', stall: 'B', name: 'Es Cokelat', description: 'Susu cokelat dingin yang creamy.', price: 8000, prepMinutes: 4, available: true, emoji: '🍫', image: '/images/stall-drinks.jpg', type: 'minuman' },
  { id: 'C01', stall: 'C', name: 'Bakso Biasa', description: 'Bakso sapi dengan kuah gurih dan mie.', price: 13000, prepMinutes: 5, available: false, emoji: '🍲', image: '/images/stall-soup.jpg', type: 'makanan' },
  { id: 'C02', stall: 'C', name: 'Bakso Jumbo', description: 'Bakso sapi ukuran jumbo dengan kuah gurih.', price: 17000, prepMinutes: 8, available: true, emoji: '🍲', image: '/images/stall-soup.jpg', type: 'makanan', popular: true },
  { id: 'C03', stall: 'C', name: 'Mie Ayam Biasa', description: 'Mie dengan ayam berbumbu dan sawi.', price: 12000, prepMinutes: 7, available: true, emoji: '🍜', image: '/images/stall-soup.jpg', type: 'makanan' },
  { id: 'C04', stall: 'C', name: 'Mie Ayam Jumbo', description: 'Mie ayam dengan topping dalam porsi lebih besar.', price: 16000, prepMinutes: 9, available: true, emoji: '🍜', image: '/images/stall-soup.jpg', type: 'makanan' },
  { id: 'C05', stall: 'C', name: 'Soto Ayam', description: 'Soto ayam dengan kuah gurih dan sayuran.', price: 15000, prepMinutes: 8, available: true, emoji: '🥘', image: '/images/stall-soup.jpg', type: 'makanan' },
  { id: 'D01', stall: 'D', name: 'Risol', description: 'Risol renyah dengan isian gurih.', price: 5000, prepMinutes: 4, available: true, emoji: '🥟', image: '/images/stall-snacks.jpg', type: 'camilan', popular: true },
  { id: 'D02', stall: 'D', name: 'Martabak Telur', description: 'Martabak telur hangat dan gurih.', price: 12000, prepMinutes: 8, available: true, emoji: '🥙', image: '/images/stall-snacks.jpg', type: 'camilan' },
  { id: 'D03', stall: 'D', name: 'Tahu Goreng', description: 'Tahu goreng renyah, enak dicocol sambal.', price: 5000, prepMinutes: 4, available: true, emoji: '🧆', image: '/images/stall-snacks.jpg', type: 'camilan' },
  { id: 'D04', stall: 'D', name: 'Tempe Goreng', description: 'Tempe goreng hangat dengan tepung berbumbu.', price: 5000, prepMinutes: 4, available: true, emoji: '🟫', image: '/images/stall-snacks.jpg', type: 'camilan' },
  { id: 'D05', stall: 'D', name: 'Pisang Goreng', description: 'Pisang goreng manis dan renyah.', price: 6000, prepMinutes: 5, available: true, emoji: '🍌', image: '/images/stall-snacks.jpg', type: 'camilan' },
];

export const paymentMethods = [
  { id: 'QRIS', title: 'QRIS', subtitle: 'Scan dari e-wallet atau mobile banking', icon: 'qr' },
  { id: 'TRANSFER_VA', title: 'Transfer VA', subtitle: 'Virtual Account SUKPay', icon: 'bank' },
  { id: 'TUNAI', title: 'Tunai di kasir', subtitle: 'Bayar langsung di kantin', icon: 'cash' },
];

export const orderStatusMeta = {
  DITERIMA: { label: 'Diterima', detail: 'Kantin sudah menerima pesananmu.', tone: 'orange', step: 0 },
  DIPROSES: { label: 'Diproses', detail: 'Pesanan sedang disiapkan.', tone: 'blue', step: 1 },
  SIAP: { label: 'Siap diambil', detail: 'Pesananmu siap. Yuk, ambil di kantin.', tone: 'green', step: 2 },
  SELESAI: { label: 'Selesai', detail: 'Terima kasih sudah memesan di SUKAntin.', tone: 'green', step: 3 },
  DIBATALKAN: { label: 'Dibatalkan', detail: 'Pesanan ini sudah dibatalkan.', tone: 'muted', step: -1 },
  MENUNGGU_PERSETUJUAN: { label: 'Menunggu persetujuan', detail: 'Permintaan pembatalan sedang ditinjau kantin.', tone: 'yellow', step: 0 },
};

export const money = (amount, spaced = false) => {
  const formatted = Number(amount || 0).toLocaleString('id-ID');
  return `Rp${spaced ? ' ' : ''}${formatted}`;
};

// Path aset di data ini berupa '/images/...'. Saat aplikasi dilayani dari
// subpath (GitHub Pages /SUKAntin/), prefix BASE_URL perlu ditambahkan.
export const assetUrl = (path) => {
  if (!path || typeof path !== 'string') return path;
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  const base = import.meta.env.BASE_URL || '/';
  return `${base.replace(/\/+$/, '')}${path.startsWith('/') ? path : `/${path}`}`;
};

const stallById = new Map(stalls.map((stall) => [stall.id, stall]));
const itemById = new Map(menuItems.map((item) => [item.id, item]));

export const getStall = (id) => stallById.get(id);
export const getItem = (id) => itemById.get(id);

export const applyCatalog = (nextStalls, nextItems) => {
  if (!Array.isArray(nextStalls) || !Array.isArray(nextItems) || !nextStalls.length || !nextItems.length) return false;
  stalls.splice(0, stalls.length, ...nextStalls);
  menuItems.splice(0, menuItems.length, ...nextItems);
  stallById.clear();
  for (const stall of stalls) stallById.set(stall.id, stall);
  itemById.clear();
  for (const item of menuItems) itemById.set(item.id, item);
  return true;
};

export const safeParse = (key, fallback) => {
  try {
    const value = window.localStorage.getItem(key);
    return value === null ? fallback : JSON.parse(value);
  } catch {
    return fallback;
  }
};

export const safeStore = (key, value) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // App remains usable if storage is disabled or full.
  }
};
