import { describe, expect, test } from 'vitest';
import { createStore } from '../admin/server/store.js';

const ENV = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k' };

const fakeSupabase = (handler) => ({
  from(table) {
    const state = { table, op: 'select', payload: null, filters: [], columns: '' };
    const chain = {
      select(columns = '*') { state.columns = columns; return chain; },
      insert(payload) { state.op = 'insert'; state.payload = payload; return chain; },
      update(payload) { state.op = 'update'; state.payload = payload; return chain; },
      eq(column, value) { state.filters.push([column, value]); return chain; },
      order() { return chain; },
      limit() { return chain; },
      ilike() { return chain; },
      then(resolve) { resolve(handler(state)); },
    };
    return chain;
  },
});

const fakeFetch = (responses = []) => {
  const calls = [];
  const fn = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method || 'GET' });
    const next = responses.shift() || { ok: true, body: {} };
    return {
      ok: next.ok !== false,
      status: next.status || 200,
      json: async () => next.body || {},
    };
  };
  fn.calls = calls;
  return fn;
};

const seller = (userId, stallId) => ({ user_id: userId, role: 'penjual', stall_id: stallId });

describe('store admin', () => {
  test('email yang sudah terdaftar dipetakan', async () => {
    const supabase = fakeSupabase((state) => {
      if (state.table === 'stalls') return { data: [{ id: 'A' }], error: null };
      return { data: [], error: null };
    });
    const fetchImpl = fakeFetch([{ ok: false, status: 422, body: { msg: 'A user with this email address has already been registered' } }]);
    const store = createStore({ supabase, env: ENV, fetchImpl });
    await expect(store.createSellerAccount({ email: 'a@b.c', password: '12345678', stallId: 'A' }))
      .rejects.toThrow('EMAIL_SUDAH_TERDAFTAR');
  });

  test('user auth dihapus bila profil gagal diperbarui', async () => {
    const supabase = fakeSupabase((state) => {
      if (state.table === 'stalls') return { data: [{ id: 'A' }], error: null };
      if (state.table === 'profiles' && state.op === 'update') return { data: [], error: null };
      return { data: [], error: null };
    });
    const fetchImpl = fakeFetch([{ ok: true, body: { id: 'u-new' } }, { ok: true, body: {} }]);
    const store = createStore({ supabase, env: ENV, fetchImpl });
    await expect(store.createSellerAccount({ email: 'a@b.c', password: '12345678', stallId: 'A' }))
      .rejects.toThrow('PROFIL_GAGAL_DIPERBARUI');
    expect(fetchImpl.calls.some((call) => call.method === 'DELETE' && call.url.endsWith('/auth/v1/admin/users/u-new'))).toBe(true);
  });

  test('kantin yang sudah punya penjual ditolak sebelum membuat user', async () => {
    const supabase = fakeSupabase((state) => {
      if (state.table === 'stalls') return { data: [{ id: 'A' }], error: null };
      if (state.table === 'profiles') return { data: [seller('u1', 'A')], error: null };
      return { data: [], error: null };
    });
    const fetchImpl = fakeFetch([]);
    const store = createStore({ supabase, env: ENV, fetchImpl });
    await expect(store.createSellerAccount({ email: 'a@b.c', password: '12345678', stallId: 'A' }))
      .rejects.toThrow('KANTIN_SUDAH_PUNYA_PENJUAL');
    expect(fetchImpl.calls.length).toBe(0);
  });

  test('relink ke kantin yang sudah ada penjualnya ditolak', async () => {
    const profiles = [seller('u1', 'A'), seller('u2', 'B')];
    const supabase = fakeSupabase((state) => {
      if (state.table === 'profiles' && state.op === 'select') {
        const byUser = state.filters.find(([column]) => column === 'user_id');
        return { data: byUser ? profiles.filter((row) => row.user_id === byUser[1]) : profiles, error: null };
      }
      if (state.table === 'stalls') return { data: [{ id: 'A' }], error: null };
      return { data: [], error: null };
    });
    const store = createStore({ supabase, env: ENV, fetchImpl: fakeFetch([]) });
    await expect(store.relinkSeller('u2', 'A')).rejects.toThrow('KANTIN_SUDAH_PUNYA_PENJUAL');
  });

  test('id kantin duplikat dipetakan, bukan kode database mentah', async () => {
    const supabase = fakeSupabase((state) => {
      if (state.table === 'stalls' && state.op === 'insert') return { data: null, error: { code: '23505', message: 'duplicate key' } };
      return { data: [], error: null };
    });
    const store = createStore({ supabase, env: ENV, fetchImpl: fakeFetch([]) });
    await expect(store.createStall({ id: 'A', name: 'Kantin A' })).rejects.toThrow('KANTIN_SUDAH_ADA');
  });

  test('detail pesanan tidak mengirim access_token', async () => {
    const supabase = fakeSupabase((state) => {
      if (state.table === 'orders') return { data: [{ id: 'o1', order_code: 'SUKA-1', access_token: 'rahasia' }], error: null };
      return { data: [], error: null };
    });
    const store = createStore({ supabase, env: ENV, fetchImpl: fakeFetch([]) });
    const detail = await store.orderDetail('o1');
    expect(detail.order.access_token).toBeUndefined();
    expect(detail.order.order_code).toBe('SUKA-1');
  });
});
