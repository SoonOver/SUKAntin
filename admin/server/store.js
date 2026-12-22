import {
  buildExceptions,
  buildFlow,
  buildKpis,
  startOfDayWIB,
  summarizeRelations,
} from './aggregate.js';
import { withLock } from './lock.js';
import { assertStallAvailable, mapAdminApiError } from './validate.js';

const ACTIVE_STATUSES = ['MENUNGGU_PERSETUJUAN', 'DITERIMA', 'DIPROSES', 'SIAP'];

const fail = (code, status = 400) => { throw Object.assign(new Error(code), { code, status }); };

export const createStore = ({ supabase, env = process.env, fetchImpl = fetch } = {}) => {
  if (!supabase) throw new Error('SUPABASE_TIDAK_TERSEDIA');

  const query = async (builder) => {
    const { data, error } = await builder;
    if (error) throw error;
    return data || [];
  };

  // Panggilan Auth Admin API memakai service key di sisi server saja.
  const adminApi = async (path, init = {}) => {
    const base = String(env.SUPABASE_URL || '').replace(/\/+$/, '');
    const key = env.SUPABASE_SERVICE_ROLE_KEY || '';
    if (!base || !key) throw new Error('SUPABASE_TIDAK_TERSEDIA');
    const response = await fetchImpl(`${base}${path}`, {
      ...init,
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        ...(init.headers || {}),
      },
    });
    const body = await response.json().catch(() => null);
    return { response, body };
  };

  const listAuthUsers = async () => {
    const { response, body } = await adminApi('/auth/v1/admin/users?per_page=200');
    if (!response.ok) throw new Error(`AUTH_ADMIN_${response.status}`);
    return Array.isArray(body) ? body : Array.isArray(body?.users) ? body.users : [];
  };

  return {
    async overview() {
      const now = new Date();
      const [orders, payments, stalls, profiles, events, menuItems] = await Promise.all([
        query(supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(500)),
        query(supabase.from('payments').select('*').order('created_at', { ascending: false }).limit(200)),
        query(supabase.from('stalls').select('*').order('id')),
        query(supabase.from('profiles').select('user_id, role, stall_id, display_name')),
        query(supabase.from('order_events').select('id, order_id, status, action, created_at')
          .gte('created_at', startOfDayWIB(now).toISOString())),
        query(supabase.from('menu_items').select('id, stall, name, price, available')),
      ]);
      return {
        freshAt: now.toISOString(),
        kpis: buildKpis(orders, now),
        flow: buildFlow(orders, events, now),
        exceptions: buildExceptions(orders, payments, stalls, profiles, now),
        relations: summarizeRelations(stalls, menuItems, orders),
        orders: orders.slice(0, 50).map((order) => ({
          id: order.id,
          code: order.order_code || order.id,
          stallId: order.stall_id,
          status: order.status,
          paymentStatus: order.payment_status,
          paymentMethod: order.payment_method,
          total: order.total,
          createdAt: order.created_at,
        })),
      };
    },

    async canteens() {
      const [stalls, menuItems, orders] = await Promise.all([
        query(supabase.from('stalls').select('*').order('id')),
        query(supabase.from('menu_items').select('id, stall, available')),
        query(supabase.from('orders').select('id, stall_id, status')),
      ]);
      return stalls.map((stall) => ({
        ...stall,
        menuCount: menuItems.filter((item) => item.stall === stall.id).length,
        availableCount: menuItems.filter((item) => item.stall === stall.id && item.available).length,
        activeOrders: orders.filter((order) => order.stall_id === stall.id && ACTIVE_STATUSES.includes(order.status)).length,
      }));
    },

    async accounts() {
      const [profiles, users] = await Promise.all([
        query(supabase.from('profiles').select('user_id, role, stall_id, display_name, created_at').order('created_at')),
        listAuthUsers(),
      ]);
      const userById = new Map(users.map((user) => [user.id, user]));
      return profiles
        .filter((profile) => profile.role === 'penjual')
        .map((profile) => ({
          userId: profile.user_id,
          email: userById.get(profile.user_id)?.email || '',
          displayName: profile.display_name || '',
          stallId: profile.stall_id || '',
          createdAt: profile.created_at,
          lastSignInAt: userById.get(profile.user_id)?.last_sign_in_at || null,
        }));
    },

    async orders(filters = {}) {
      let builder = supabase
        .from('orders')
        .select('id, order_code, stall_id, status, payment_method, payment_status, total, created_at, table_number')
        .order('created_at', { ascending: false })
        .limit(200);
      if (filters.status) builder = builder.eq('status', String(filters.status));
      if (filters.kantin) builder = builder.eq('stall_id', String(filters.kantin));
      if (filters.payment) builder = builder.eq('payment_status', String(filters.payment));
      if (filters.q) builder = builder.ilike('order_code', `%${String(filters.q).slice(0, 40)}%`);
      const rows = await query(builder);
      return rows.map((order) => ({ ...order, code: order.order_code || order.id }));
    },

    async orderDetail(id) {
      const rows = await query(supabase.from('orders').select('*').eq('id', String(id)).limit(1));
      if (!rows.length) return null;
      const order = { ...rows[0] };
      delete order.access_token;
      const [payments, events] = await Promise.all([
        query(supabase.from('payments').select('id, order_id, provider, method, gross_amount, status, payment_type, created_at, updated_at').eq('order_id', order.id).order('created_at', { ascending: false })),
        query(supabase.from('order_events').select('id, action, status, note, actor_role, created_at').eq('order_id', order.id).order('created_at')),
      ]);
      return { order, payments, events };
    },

    async createStall(data) {
      try {
        const rows = await query(supabase.from('stalls').insert(data).select());
        if (!rows.length) fail('KANTIN_GAGAL_DISIMPAN', 500);
        return rows[0];
      } catch (error) {
        if (error?.code === '23505') fail('KANTIN_SUDAH_ADA', 409);
        throw error;
      }
    },

    async updateStall(id, data) {
      const rows = await query(supabase.from('stalls').update(data).eq('id', id).select());
      if (!rows.length) fail('KANTIN_TIDAK_ADA', 404);
      return rows[0];
    },

    async createSellerAccount({ email, password, stallId, displayName }) {
      // Cek-lalu-tulis harus berurutan per kantin agar dua request tidak
      // sama-sama lolos dan menghubungkan dua penjual ke kantin yang sama.
      return withLock(`stall:${stallId}`, async () => {
        const [stalls, profiles] = await Promise.all([
          query(supabase.from('stalls').select('id')),
          query(supabase.from('profiles').select('user_id, role, stall_id')),
        ]);
        if (!stalls.some((stall) => stall.id === stallId)) fail('KANTIN_TIDAK_ADA', 404);
        assertStallAvailable(profiles.filter((profile) => profile.role === 'penjual'), stallId, null);

        let userId = null;
        try {
          const { response, body } = await adminApi('/auth/v1/admin/users', {
            method: 'POST',
            body: JSON.stringify({
              email,
              password,
              email_confirm: true,
              user_metadata: displayName ? { display_name: displayName } : {},
            }),
          });
          if (!response.ok || !body?.id) {
            fail(mapAdminApiError(body?.msg || body?.message || body?.error), 400);
          }
          userId = body.id;

          const updated = await query(supabase.from('profiles')
            .update({ role: 'penjual', stall_id: stallId, ...(displayName ? { display_name: displayName } : {}) })
            .eq('user_id', userId)
            .select('user_id'));
          if (!updated.length) fail('PROFIL_GAGAL_DIPERBARUI', 500);
          return { userId, email, stallId };
        } catch (error) {
          // Jangan tinggalkan akun Auth yatim bila langkah berikutnya gagal.
          if (userId) {
            await adminApi(`/auth/v1/admin/users/${encodeURIComponent(userId)}`, { method: 'DELETE' })
              .catch(() => undefined);
          }
          throw error;
        }
      });
    },

    async relinkSeller(userId, stallId) {
      const apply = async () => {
        const rows = await query(supabase.from('profiles')
          .select('user_id, role, stall_id')
          .eq('user_id', String(userId)));
        const profile = rows[0];
        if (!profile || profile.role !== 'penjual') fail('AKUN_TIDAK_ADA', 404);

        if (stallId) {
          const stalls = await query(supabase.from('stalls').select('id').eq('id', stallId));
          if (!stalls.length) fail('KANTIN_TIDAK_ADA', 404);
          const sellers = await query(supabase.from('profiles').select('user_id, stall_id').eq('role', 'penjual'));
          assertStallAvailable(sellers, stallId, profile.user_id);
        }

        const updated = await query(supabase.from('profiles')
          .update({ stall_id: stallId })
          .eq('user_id', profile.user_id)
          .select('user_id, stall_id'));
        if (!updated.length) fail('AKUN_GAGAL_DIPERBARUI', 500);
        return { userId: profile.user_id, stallId };
      };
      // Kunci pada kantin tujuan: operasi link lain ke kantin itu menunggu.
      return stallId ? withLock(`stall:${stallId}`, apply) : apply();
    },
  };
};
