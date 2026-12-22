import { describe, expect, test } from 'vitest';
import { assertStallAvailable, mapAdminApiError, validateNewAccount, validateRelink, validateStallInput } from '../admin/server/validate.js';

describe('validasi admin', () => {
  test('kantin wajib id dan nama', () => {
    expect(() => validateStallInput({ id: '', name: 'X' }, { create: true })).toThrow('KANTIN_TIDAK_VALID');
    expect(() => validateStallInput({ id: 'E', name: '' }, { create: true })).toThrow('KANTIN_TIDAK_VALID');
    expect(validateStallInput({ id: 'E', name: 'Kantin E' }, { create: true })).toMatchObject({ id: 'E', name: 'Kantin E', queue: 0, estimate: 10 });
  });

  test('akun wajib email valid dan password 8 karakter', () => {
    expect(() => validateNewAccount({ email: 'x', password: '12345678', stallId: 'A' })).toThrow('EMAIL_TIDAK_VALID');
    expect(() => validateNewAccount({ email: 'a@b.c', password: 'short', stallId: 'A' })).toThrow('PASSWORD_TIDAK_VALID');
    expect(validateNewAccount({ email: ' a@b.c ', password: '12345678', stallId: 'A' })).toMatchObject({ email: 'a@b.c', stallId: 'A' });
  });

  test('kantin yang sudah punya penjual ditolak', () => {
    expect(() => assertStallAvailable([{ user_id: 'u1', stall_id: 'A' }], 'A', null)).toThrow('KANTIN_SUDAH_PUNYA_PENJUAL');
    expect(() => assertStallAvailable([{ user_id: 'u1', stall_id: 'A' }], 'A', 'u1')).not.toThrow();
  });

  test('relink hanya menerima id kantin valid atau kosong', () => {
    expect(validateRelink({ stallId: 'a' })).toEqual({ stallId: 'A' });
    expect(validateRelink({ stallId: '' })).toEqual({ stallId: null });
    expect(() => validateRelink({ stallId: '??' })).toThrow('KANTIN_TIDAK_VALID');
  });

  test('error Admin API email duplikat dipetakan', () => {
    expect(mapAdminApiError('A user with this email address has already been registered')).toBe('EMAIL_SUDAH_TERDAFTAR');
    expect(mapAdminApiError('something else')).toBe('AKUN_GAGAL_DIBUAT');
  });
});
