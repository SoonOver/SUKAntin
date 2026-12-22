import { createClient } from '@supabase/supabase-js';

// URL dan kunci "publishable" aman dipakai di aplikasi (dibatasi RLS di server).
// Kunci rahasia (service role, Midtrans Server Key) hanya ada di Edge Function.
export const SUPABASE_URL = 'https://uvonotaevfefgvaefbnb.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_w0FB65FYZoWtbesSSE-e8g_x27k3bzV';

// Mode demo (GitHub Pages): tidak boleh ada koneksi ke database sama sekali.
export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === '1';

export const backend = DEMO_MODE ? null : createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
    // Terpisah dari sesi aplikasi pembeli bila keduanya berbagi origin.
    storageKey: 'sukantin.penjual.auth',
  },
});

const requireData = (result) => {
  if (result.error) throw result.error;
  return result.data;
};

export const getSellerSession = async () => (DEMO_MODE ? null : requireData(await backend.auth.getSession())?.session || null);

export const signInSeller = async (email, password) => {
  if (DEMO_MODE) throw new Error('Mode demo: login penjual hanya tersedia di aplikasi aslinya.');
  const data = requireData(await backend.auth.signInWithPassword({
    email: String(email || '').trim(),
    password: String(password || ''),
  }));
  return data.session;
};

export const signOutSeller = async () => {
  if (DEMO_MODE) return;
  try {
    const { error } = await backend.auth.signOut();
    if (!error) return;
  } catch {
    // Jaringan gagal; lanjut bersihkan sesi lokal.
  }
  // Saat offline, server tidak bisa dihubungi; tetap bersihkan sesi lokal.
  await backend.auth.signOut({ scope: 'local' });
};

// Pantau perubahan sesi (token refresh, logout dari tab/aplikasi lain).
export const onSellerAuthChange = (callback) => {
  if (DEMO_MODE) return () => {};
  const { data } = backend.auth.onAuthStateChange((event, session) => callback(event, session));
  return () => data.subscription.unsubscribe();
};

const mapProfile = (row) => row && ({
  role: row.role || 'pembeli',
  displayName: row.display_name || '',
  stallId: row.stall_id || '',
});

export const loadSellerProfile = async () => {
  const { data: userData, error: userError } = await backend.auth.getUser();
  if (userError) throw userError;
  const user = userData?.user;
  if (!user) throw new Error('Sesi berakhir. Silakan masuk lagi.');

  const row = requireData(await backend
    .from('profiles')
    .select('user_id, role, display_name, stall_id')
    .eq('user_id', user.id)
    .maybeSingle());

  return row ? { ...mapProfile(row), email: user.email || '' } : null;
};

export const fetchStall = async (stallId) => {
  if (!stallId) return null;
  const row = requireData(await backend
    .from('stalls')
    .select('id, name, category, tagline, emoji, color, hours')
    .eq('id', stallId)
    .maybeSingle());
  return row || null;
};

// Nama/harga menu dipakai sebagai cadangan bila baris pesanan hanya menyimpan menu_id.
export const fetchStallMenu = async (stallId) => {
  if (!stallId) return [];
  const rows = requireData(await backend
    .from('menu_items')
    .select('id, name, price, emoji, type, available')
    .eq('stall', stallId)
    .order('id'));
  return rows || [];
};

// RLS membatasi update ke menu kantin milik penjual yang sedang masuk.
export const setMenuAvailability = async (menuId, available) => {
  const id = String(menuId || '').trim();
  if (!id) throw new Error('Menu tidak valid.');
  requireData(await backend
    .from('menu_items')
    .update({ available: Boolean(available) })
    .eq('id', id)
    .select('id'));
};

export const fetchMenuIndex = async (stallId = null) => {
  let query = backend.from('menu_items').select('id, stall, name, price, emoji');
  if (stallId) query = query.eq('stall', stallId);
  const rows = requireData(await query);
  return Object.fromEntries((rows || []).map((row) => [row.id, row]));
};

const toNumber = (value, fallback = 0) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};

const mapLine = (line, index) => {
  if (!line || typeof line !== 'object') return null;
  const menuId = line.menu_id || line.menuId || line.itemId || line.item_id || line.id || '';
  const qty = toNumber(line.qty ?? line.quantity, 0);
  if (!menuId && !line.name && !qty) return null;
  return {
    key: `${menuId || 'baris'}-${index}`,
    menuId,
    name: line.name || line.item_name || line.menu_name || '',
    price: toNumber(line.price ?? line.unit_price ?? line.unitPrice, 0),
    qty: qty > 0 ? qty : 1,
    note: line.note || '',
    emoji: line.emoji || '',
  };
};

export const mapOrderRow = (row) => ({
  id: row.id,
  code: row.order_code || row.id,
  stallId: row.stall_id || '',
  status: row.status || 'MENUNGGU_PERSETUJUAN',
  paymentMethod: row.payment_method || null,
  paymentStatus: row.payment_status || null,
  total: toNumber(row.total, 0),
  lines: (Array.isArray(row.lines) ? row.lines : []).map(mapLine).filter(Boolean),
  table: row.table_number ?? null,
  note: row.note || '',
  createdAt: row.created_at || new Date().toISOString(),
  history: Array.isArray(row.history) ? row.history : [],
  cancellationReason: row.cancellation_reason || '',
});

// Kolom yang dibutuhkan dashboard penjual. Jangan select('*'): access_token
// pesanan adalah kunci publik untuk cek status dan tidak perlu ada di klien ini.
const ORDER_COLUMNS = [
  'id', 'order_code', 'stall_id', 'status', 'payment_method', 'payment_status',
  'total', 'lines', 'table_number', 'note', 'created_at', 'cancellation_reason',
].join(', ');

const ACTIVE_STATUSES = ['MENUNGGU_PERSETUJUAN', 'DITERIMA', 'DIPROSES', 'SIAP'];

export const fetchStallOrders = async (stallId, { limit = 100 } = {}) => {
  if (!stallId) throw new Error('Akun penjual belum terhubung ke kantin.');
  const base = () => backend.from('orders').select(ORDER_COLUMNS).eq('stall_id', stallId);
  // Pesanan yang masih berjalan tidak boleh terpotong batas; riwayat cukup
  // sejumlah terbaru agar daftar tetap ringan.
  const [activeRows, historyRows] = await Promise.all([
    requireData(await base().in('status', ACTIVE_STATUSES).order('created_at', { ascending: false })),
    requireData(await base().in('status', ['SELESAI', 'DIBATALKAN']).order('created_at', { ascending: false }).limit(limit)),
  ]);
  return [...(activeRows || []), ...(historyRows || [])].map(mapOrderRow);
};

// Rentang hari lokal perangkat (bukan UTC), dikonversi ke ISO untuk timestamptz.
const localDayRange = (date = new Date()) => {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start, end };
};

// Pesanan hari ini untuk laporan, tanpa batas 100 seperti daftar utama.
// Predikat eq(stall_id) + range(created_at) dilayani index
// orders_stall_created_idx (stall_id, created_at desc).
export const fetchTodayOrders = async (stallId, date = new Date()) => {
  if (!stallId) throw new Error('Akun penjual belum terhubung ke kantin.');
  const { start, end } = localDayRange(date);
  const rows = requireData(await backend
    .from('orders')
    .select('id, status, total, payment_method, payment_status, created_at')
    .eq('stall_id', stallId)
    .gte('created_at', start.toISOString())
    .lt('created_at', end.toISOString()));
  return (rows || []).map((row) => ({
    id: row.id,
    status: row.status || 'MENUNGGU_PERSETUJUAN',
    total: toNumber(row.total, 0),
    paymentMethod: row.payment_method || null,
    paymentStatus: row.payment_status || null,
    createdAt: row.created_at || start.toISOString(),
  }));
};

// Nilai filter realtime memakai sintaks PostgREST; kutip bila ada karakter khusus.
export const realtimeFilterValue = (value) => (/^[A-Za-z0-9_-]+$/.test(value)
  ? value
  : `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`);

export const subscribeStallOrders = (stallId, onChange, onStatus) => {
  const stall = String(stallId || '').trim();
  if (!stall) throw new Error('Akun penjual belum terhubung ke kantin.');
  const unique = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const channel = backend
    .channel(`stall-orders-${unique}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'orders', filter: `stall_id=eq.${realtimeFilterValue(stall)}` },
      (payload) => onChange?.(payload),
    )
    .subscribe((status) => onStatus?.(status));

  return () => { backend.removeChannel(channel); };
};

const uniqueTopic = (prefix) => `${prefix}-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;

// Perubahan katalog kantin (nama/antrean/menu) dari dashboard admin atau perangkat lain.
export const subscribeStallData = (stallId, onChange, onStatus) => {
  const stall = String(stallId || '').trim();
  if (!stall) throw new Error('Akun penjual belum terhubung ke kantin.');
  const channel = backend
    .channel(uniqueTopic('stall-data'))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'stalls', filter: `id=eq.${realtimeFilterValue(stall)}` }, (payload) => onChange?.(payload))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'menu_items', filter: `stall=eq.${realtimeFilterValue(stall)}` }, (payload) => onChange?.(payload))
    .subscribe((status) => onStatus?.(status));
  return () => { backend.removeChannel(channel); };
};

// Perubahan profil penjual sendiri (mis. admin memindahkan akun ke kantin lain).
export const subscribeSellerProfile = (userId, onChange) => {
  const id = String(userId || '').trim();
  if (!id) return () => {};
  const channel = backend
    .channel(uniqueTopic('seller-profile'))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles', filter: `user_id=eq.${realtimeFilterValue(id)}` }, (payload) => onChange?.(payload))
    .subscribe();
  return () => { backend.removeChannel(channel); };
};

const SELLER_ACTIONS = new Set(['terima', 'proses', 'siap', 'selesai', 'tolak', 'batal', 'tunai_lunas']);

export const sellerUpdateOrder = async (orderId, action, reason = null) => {
  const id = String(orderId || '').trim();
  const act = String(action || '').trim().toLowerCase();
  if (!id || !SELLER_ACTIONS.has(act)) throw new Error('Aksi pesanan tidak lengkap.');
  const data = requireData(await backend.rpc('seller_update_order', {
    p_order_id: id,
    p_action: act,
    p_reason: reason ? String(reason).trim() : null,
  }));
  return data;
};


