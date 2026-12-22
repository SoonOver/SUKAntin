import { createClient } from '@supabase/supabase-js';

// URL dan kunci "publishable" aman dipakai di aplikasi (dibatasi RLS di server).
// Kunci rahasia (service role, Midtrans Server Key) hanya ada di Edge Function.
export const SUPABASE_URL = 'https://uvonotaevfefgvaefbnb.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_w0FB65FYZoWtbesSSE-e8g_x27k3bzV';

// Mode demo (GitHub Pages): tidak boleh ada koneksi ke database sama sekali.
// Build demo mengeset VITE_DEMO_MODE=1; semua fungsi di bawah memakai data lokal.
export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === '1';

export const backend = DEMO_MODE ? null : createClient(SUPABASE_URL, SUPABASE_KEY);

// Struk pesanan: {code, token} disimpan per order id supaya status tetap bisa dicek tanpa akun.
const RECEIPTS_KEY = 'sukantin.v2.receipts';
// Naik setiap sesi direset; fetch yang sedang berjalan tidak boleh menulis
// struk lama lagi setelah reset.
let sessionEpoch = 0;

const readReceipts = () => {
  if (typeof window === 'undefined') return {};
  try {
    const value = JSON.parse(window.localStorage.getItem(RECEIPTS_KEY) || '{}');
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
};

const writeReceipts = (receipts) => {
  if (typeof window === 'undefined') return;
  try {
    // Batasi ukuran supaya localStorage tidak tumbuh tanpa batas.
    const entries = Object.entries(receipts);
    const kept = entries.length > 200
      ? Object.fromEntries(entries.sort((a, b) => (b[1]?.savedAt || 0) - (a[1]?.savedAt || 0)).slice(0, 200))
      : receipts;
    window.localStorage.setItem(RECEIPTS_KEY, JSON.stringify(kept));
  } catch {
    // Aplikasi tetap jalan bila storage penuh atau dimatikan.
  }
};

// Simpan beberapa struk sekaligus: satu baca + satu tulis localStorage.
const saveReceipts = (entries) => {
  if (typeof window === 'undefined' || !Array.isArray(entries) || !entries.length) return;
  const receipts = readReceipts();
  let changed = false;
  for (const [orderId, receipt] of entries) {
    if (!orderId || !receipt) continue;
    const previous = receipts[orderId] || {};
    const next = {
      code: receipt.code || receipt.order_code || previous.code || null,
      token: receipt.token || receipt.access_token || previous.token || null,
    };
    if (!next.code && !next.token) continue;
    if (previous.code === next.code && previous.token === next.token) continue;
    receipts[orderId] = { ...next, savedAt: Date.now() };
    changed = true;
  }
  if (changed) writeReceipts(receipts);
};

export const saveReceipt = (orderId, receipt) => saveReceipts([[orderId, receipt]]);

export const getReceipt = (orderId) => (orderId ? readReceipts()[orderId] || null : null);

export const clearReceipts = () => {
  sessionEpoch += 1;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(RECEIPTS_KEY);
  } catch {
    // Abaikan storage yang tidak tersedia.
  }
};

// Sesi anonim Supabase dibuat sekali di belakang layar; pembeli tidak perlu akun.
let sessionPromise = null;
export const ensureSession = async () => {
  if (DEMO_MODE) return null;
  const { data, error } = await backend.auth.getSession();
  if (error) throw error;
  if (data?.session) return data.session;
  if (!sessionPromise) {
    sessionPromise = (async () => {
      // Cek ulang: pemanggil lain bisa saja baru membuat sesi saat kita menunggu.
      const { data: latest, error: latestError } = await backend.auth.getSession();
      if (latestError) throw latestError;
      if (latest?.session) return latest.session;
      const { data: signed, error: signInError } = await backend.auth.signInAnonymously();
      if (signInError) throw signInError;
      if (!signed?.session) throw new Error('SESI_TIDAK_TERSEDIA');
      return signed.session;
    })().finally(() => {
      sessionPromise = null;
    });
  }
  return sessionPromise;
};

// Reset demo: keluar dari sesi anonim supaya perangkat mulai dengan identitas baru.
export const resetSession = async () => {
  sessionEpoch += 1;
  if (DEMO_MODE) return;
  try {
    // Scope lokal tidak butuh jaringan; sesi anonim di server tidak menyimpan data yang berguna.
    await backend.auth.signOut({ scope: 'local' });
  } catch {
    // Abaikan; data lokal tetap direset walau storage tidak tersedia.
  }
};

export const loadCatalog = async () => {
  if (DEMO_MODE) throw new Error('MODE_DEMO');
  const [stallResult, itemResult] = await Promise.all([
    backend.from('stalls').select('*').order('id'),
    backend.from('menu_items').select('*').order('id'),
  ]);
  if (stallResult.error) throw stallResult.error;
  if (itemResult.error) throw itemResult.error;
  return {
    stalls: (stallResult.data || []).map((row) => ({
      id: row.id,
      name: row.name,
      category: row.category,
      tagline: row.tagline,
      rating: row.rating === null ? null : Number(row.rating),
      queue: row.queue,
      estimate: row.estimate,
      color: row.color,
      image: row.image,
      emoji: row.emoji,
      hours: row.hours,
    })),
    items: (itemResult.data || []).map((row) => ({
      id: row.id,
      stall: row.stall,
      name: row.name,
      description: row.description,
      price: row.price,
      prepMinutes: row.prep_minutes,
      available: row.available,
      emoji: row.emoji,
      image: row.image,
      type: row.type,
      popular: row.popular,
    })),
  };
};

const normalizeLines = (lines) => (Array.isArray(lines) ? lines : []).map((line) => {
  if (!line || typeof line !== 'object') return line;
  return { ...line, itemId: line.itemId || line.menu_id || line.item_id || line.id };
});

const fromOrderRow = (row) => {
  const createdAt = new Date(row.created_at).getTime();
  return {
    id: row.id,
    orderCode: row.order_code || null,
    groupId: row.group_id || null,
    stallId: row.stall_id || null,
    lines: normalizeLines(row.lines),
    stallIds: Array.isArray(row.stall_ids) && row.stall_ids.length ? row.stall_ids : row.stall_id ? [row.stall_id] : [],
    status: row.status,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    cashPayments: row.cash_payments && typeof row.cash_payments === 'object' && !Array.isArray(row.cash_payments) ? row.cash_payments : {},
    table: row.table_number,
    total: Number(row.total || 0),
    createdAt: Number.isFinite(createdAt) ? createdAt : Date.now(),
    history: Array.isArray(row.history) ? row.history : [],
    note: row.note || null,
    ...(row.cancellation_reason ? { cancellationReason: row.cancellation_reason } : {}),
  };
};

// RLS otomatis membatasi hasil ke pesanan milik sesi ini.
export const fetchOrders = async () => {
  if (DEMO_MODE) return [];
  await ensureSession();
  const epoch = sessionEpoch;
  const { data, error } = await backend.from('orders').select('*').order('created_at', { ascending: false }).limit(100);
  if (error) throw error;
  // Reset bisa terjadi saat request berjalan: jangan tulis ulang struk lama.
  if (epoch === sessionEpoch) saveReceipts((data || []).map((row) => [row.id, { code: row.order_code, token: row.access_token }]));
  return (data || []).map(fromOrderRow);
};

// Pesanan dibuat hanya lewat RPC create_orders; klien tidak pernah mengirim harga.
export const createOrders = async ({ lines, tableNumber = null, paymentMethod = 'QRIS', idempotencyKey = null, note = null } = {}) => {
  if (DEMO_MODE) throw new Error('MODE_DEMO');
  await ensureSession();
  const items = (Array.isArray(lines) ? lines : []).flatMap((line) => {
    const menuId = line?.menu_id || line?.itemId || line?.item?.id || line?.id;
    if (!menuId) return [];
    const qty = Math.floor(Number(line?.qty));
    if (!Number.isFinite(qty) || qty < 1) throw new Error('QTY_TIDAK_VALID');
    const lineNote = typeof line?.note === 'string' ? line.note.trim() : '';
    return [{ menu_id: menuId, qty, ...(lineNote ? { note: lineNote } : {}) }];
  });
  if (!items.length) throw new Error('KERANJANG_KOSONG');
  const { data, error } = await backend.rpc('create_orders', {
    p_items: items,
    p_table_number: tableNumber ?? null,
    p_payment_method: paymentMethod,
    p_idempotency_key: idempotencyKey,
    p_note: note,
  });
  if (error) throw error;
  const created = Array.isArray(data?.orders) ? data.orders : [];
  saveReceipts(created.map((order) => [order?.id, order]));
  return data || null;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Status publik: cukup kode pesanan + token dari struk, tanpa login.
export const getOrderStatus = async (code, token) => {
  if (DEMO_MODE) return null;
  const cleanCode = String(code || '').trim().toUpperCase();
  const cleanToken = String(token || '').trim().toLowerCase();
  // Token adalah kolom uuid; validasi dulu supaya input URL tidak menjadi error cast di server.
  if (!cleanCode || cleanCode.length > 64 || !UUID_PATTERN.test(cleanToken)) return null;
  const { data, error } = await backend.rpc('get_order_status', { p_code: cleanCode, p_token: cleanToken });
  if (error) throw error;
  return data || null;
};

export const saveRating = async (entry = {}) => {
  if (DEMO_MODE) return undefined;
  const stars = Number(entry.stars);
  if (!entry.orderId || !entry.stallId || !Number.isInteger(stars) || stars < 1 || stars > 5) {
    throw new Error('RATING_TIDAK_VALID');
  }
  await ensureSession();
  const { error } = await backend.from('ratings').insert({
    order_id: entry.orderId,
    stall_id: entry.stallId,
    stars,
    comment: typeof entry.comment === 'string' ? entry.comment.slice(0, 500) : '',
  });
  if (error) throw error;
};

export const startMidtransPayment = async ({ orderId, method, customerName } = {}) => {
  if (!orderId) throw new Error('ORDER_TIDAK_VALID');
  // Di demo tidak ada gateway: aplikasi memakai simulasi pembayaran lokal.
  if (DEMO_MODE) return { configured: false, mode: 'demo' };
  await ensureSession();
  const { data, error } = await backend.functions.invoke('midtrans-create', {
    body: { order_id: orderId, method, customer_name: customerName },
  });
  if (error) throw error;
  return data;
};

export const fetchPayment = async (orderId) => {
  if (!orderId || DEMO_MODE) return null;
  await ensureSession();
  const { data, error } = await backend
    .from('payments')
    .select('*')
    .eq('order_id', orderId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
};

let channelSeq = 0;

// Katalog (kantin + menu) bisa berubah dari dashboard admin: muat ulang saat realtime memberi tahu.
export const subscribeCatalog = (onChange, onStatus) => {
  if (DEMO_MODE) return () => {};
  const topic = `catalog-sync-${Date.now()}-${++channelSeq}`;
  const notify = (payload) => { if (typeof onChange === 'function') onChange(payload); };
  const channel = backend
    .channel(topic)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'stalls' }, notify)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'menu_items' }, notify)
    .subscribe((status) => {
      if (typeof onStatus === 'function') onStatus(status);
    });
  let removed = false;
  return () => {
    if (removed) return;
    removed = true;
    backend.removeChannel(channel);
  };
};

export const subscribeOrders = (onChange, onStatus) => {
  if (DEMO_MODE) return () => {};
  // Topik unik per langganan supaya dua subscribe tidak bertabrakan.
  const topic = `orders-sync-${Date.now()}-${++channelSeq}`;
  const channel = backend
    .channel(topic)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, (payload) => {
      if (typeof onChange === 'function') onChange(payload);
    })
    .subscribe((status) => {
      if (typeof onStatus === 'function') onStatus(status);
    });
  let removed = false;
  return () => {
    if (removed) return;
    removed = true;
    backend.removeChannel(channel);
  };
};
