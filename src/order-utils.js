const ACTION_LABELS = {
  create: 'Pesanan dibuat',
  terima: 'Diterima kantin',
  proses: 'Sedang diproses',
  siap: 'Siap diambil',
  selesai: 'Selesai',
  tolak: 'Ditolak kantin',
  batal: 'Dibatalkan',
  tunai_lunas: 'Tunai lunas',
  pembayaran: 'Pembayaran',
};

export const statusActionLabel = (action) => ACTION_LABELS[action] || action || 'Pembaruan status';

export const paymentStatusLabel = (status) => (status === 'LUNAS'
  ? 'Lunas'
  : status === 'DIKEMBALIKAN' ? 'Dikembalikan' : 'Belum lunas');

const DIGITAL_PAYMENT_METHODS = new Set(['QRIS', 'TRANSFER_VA']);
const FINAL_ORDER_STATUSES = new Set(['DIBATALKAN', 'SELESAI']);

// Pesanan digital yang masih berjalan dan belum dibayar bisa dibuka lagi halaman pembayarannya.
export const canResumePayment = (order) => Boolean(order)
  && DIGITAL_PAYMENT_METHODS.has(order.paymentMethod)
  && order.paymentStatus !== 'LUNAS'
  && order.paymentStatus !== 'DIKEMBALIKAN'
  && !FINAL_ORDER_STATUSES.has(order.status);

export const resolveShareBaseUrl = ({ configured, isTauri, origin, pathname } = {}) => {
  if (configured) return String(configured);
  // Di dalam APK tidak ada alamat web publik; tautan ke demo justru menyesatkan.
  if (isTauri || !origin) return null;
  return `${origin}${pathname || '/'}`;
};

export const buildStatusShareUrl = (base, code, token) => {
  if (!base || !code || !token) return null;
  try {
    const url = new URL(base);
    url.searchParams.set('order', code);
    url.searchParams.set('token', token);
    return url.toString();
  } catch {
    return null;
  }
};
