import { createClient } from '@supabase/supabase-js';

// URL dan kunci "publishable" aman dipakai di aplikasi (dibatasi RLS di server).
// Kunci rahasia (service role, Midtrans Server Key) hanya ada di Edge Function.
export const SUPABASE_URL = 'https://uvonotaevfefgvaefbnb.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_w0FB65FYZoWtbesSSE-e8g_x27k3bzV';

export const backend = createClient(SUPABASE_URL, SUPABASE_KEY);

export const loadCatalog = async () => {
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

const toOrderRow = (order) => ({
  id: order.id,
  lines: order.lines || [],
  stall_ids: order.stallIds || [],
  status: order.status,
  payment_method: order.paymentMethod ?? null,
  payment_status: order.paymentStatus ?? null,
  cash_payments: order.cashPayments || {},
  table_number: order.table ?? null,
  total: order.total ?? 0,
  created_at: new Date(order.createdAt || Date.now()).toISOString(),
  history: order.history || [],
  cancellation_reason: order.cancellationReason ?? null,
});

const fromOrderRow = (row) => ({
  id: row.id,
  lines: row.lines || [],
  stallIds: row.stall_ids || [],
  status: row.status,
  paymentMethod: row.payment_method,
  paymentStatus: row.payment_status,
  cashPayments: row.cash_payments || {},
  table: row.table_number,
  total: row.total,
  createdAt: new Date(row.created_at).getTime(),
  history: row.history || [],
  ...(row.cancellation_reason ? { cancellationReason: row.cancellation_reason } : {}),
});

export const fetchOrders = async () => {
  const { data, error } = await backend.from('orders').select('*').order('created_at', { ascending: false }).limit(100);
  if (error) throw error;
  return (data || []).map(fromOrderRow);
};

export const saveOrder = async (order) => {
  const { error } = await backend.from('orders').upsert(toOrderRow(order));
  if (error) throw error;
};

export const deleteAllOrders = async () => {
  const { error } = await backend.from('orders').delete().neq('id', '');
  if (error) throw error;
};

export const saveRating = async (entry) => {
  const { error } = await backend.from('ratings').insert({
    order_id: entry.orderId,
    stall_id: entry.stallId,
    stars: entry.stars,
    comment: entry.comment || '',
  });
  if (error) throw error;
};

export const startMidtransPayment = async ({ orderId, grossAmount, method, customerName }) => {
  const { data, error } = await backend.functions.invoke('midtrans-create', {
    body: { order_id: orderId, gross_amount: grossAmount, method, customer_name: customerName },
  });
  if (error) throw error;
  return data;
};

export const fetchPayment = async (orderId) => {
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

export const subscribeOrders = (onChange) => {
  const channel = backend
    .channel('orders-sync')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, onChange)
    .subscribe();
  return () => { backend.removeChannel(channel); };
};
