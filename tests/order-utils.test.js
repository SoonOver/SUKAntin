import { describe, expect, test } from 'vitest';
import {
  buildStatusShareUrl,
  canResumePayment,
  paymentStatusLabel,
  resolveShareBaseUrl,
  statusActionLabel,
} from '../src/order-utils.js';

describe('statusActionLabel', () => {
  test('memberi label untuk aksi pembayaran dari webhook', () => {
    expect(statusActionLabel('pembayaran')).toBe('Pembayaran');
  });

  test('memberi label untuk aksi penjual', () => {
    expect(statusActionLabel('terima')).toBe('Diterima kantin');
  });

  test('mengembalikan aksi mentah bila tidak dikenal', () => {
    expect(statusActionLabel('aksi_baru')).toBe('aksi_baru');
  });
});

describe('paymentStatusLabel', () => {
  test('menerjemahkan status pembayaran', () => {
    expect(paymentStatusLabel('LUNAS')).toBe('Lunas');
    expect(paymentStatusLabel('DIKEMBALIKAN')).toBe('Dikembalikan');
    expect(paymentStatusLabel('BELUM_LUNAS')).toBe('Belum lunas');
  });
});

describe('canResumePayment', () => {
  const order = { status: 'DITERIMA', paymentMethod: 'QRIS', paymentStatus: 'BELUM_LUNAS' };

  test('true untuk pesanan digital yang belum lunas dan masih berjalan', () => {
    expect(canResumePayment(order)).toBe(true);
  });

  test('false untuk pesanan tunai', () => {
    expect(canResumePayment({ ...order, paymentMethod: 'TUNAI' })).toBe(false);
  });

  test('false untuk pesanan yang sudah lunas', () => {
    expect(canResumePayment({ ...order, paymentStatus: 'LUNAS' })).toBe(false);
  });

  test('false untuk pesanan yang sudah final', () => {
    expect(canResumePayment({ ...order, status: 'SELESAI' })).toBe(false);
    expect(canResumePayment({ ...order, status: 'DIBATALKAN' })).toBe(false);
  });
});

describe('resolveShareBaseUrl', () => {
  test('memakai URL yang dikonfigurasi di semua lingkungan', () => {
    expect(resolveShareBaseUrl({ configured: 'https://app.example/', isTauri: true })).toBe('https://app.example/');
  });

  test('di Tauri tanpa URL publik, tautan status tidak dibuat', () => {
    expect(resolveShareBaseUrl({ configured: '', isTauri: true })).toBeNull();
  });

  test('di web memakai origin dan path halaman', () => {
    expect(resolveShareBaseUrl({ configured: '', isTauri: false, origin: 'https://a.example', pathname: '/b/' }))
      .toBe('https://a.example/b/');
  });
});

describe('buildStatusShareUrl', () => {
  test('menyertakan kode dan token', () => {
    const url = new URL(buildStatusShareUrl('https://app.example/', 'SUKA-AB12C', 'token-1'));
    expect(url.searchParams.get('order')).toBe('SUKA-AB12C');
    expect(url.searchParams.get('token')).toBe('token-1');
  });

  test('null bila tidak ada base atau struk', () => {
    expect(buildStatusShareUrl(null, 'SUKA-AB12C', 'token-1')).toBeNull();
    expect(buildStatusShareUrl('https://app.example/', '', 'token-1')).toBeNull();
    expect(buildStatusShareUrl('https://app.example/', 'SUKA-AB12C', '')).toBeNull();
  });
});
