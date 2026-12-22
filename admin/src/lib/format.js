export const rupiah = (value) => `Rp${Number(value || 0).toLocaleString('id-ID')}`;

const timeFormatter = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const dateFormatter = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export const clock = (value) => timeFormatter.format(value instanceof Date ? value : new Date(value));

export const dateTime = (value) => dateFormatter.format(value instanceof Date ? value : new Date(value));

export const STATUS_LABEL = {
  MENUNGGU_PERSETUJUAN: 'Menunggu',
  DITERIMA: 'Diterima',
  DIPROSES: 'Diproses',
  SIAP: 'Siap diambil',
  SELESAI: 'Selesai',
  DIBATALKAN: 'Dibatalkan',
  BELUM_LUNAS: 'Belum lunas',
  LUNAS: 'Lunas',
  DIKEMBALIKAN: 'Dikembalikan',
  PENDING: 'Pending',
  PAID: 'Paid',
  FAILED: 'Gagal',
  REFUNDED: 'Refund',
  PARTIAL_REFUND: 'Refund sebagian',
  SUPERSEDED: 'Digantikan',
};
