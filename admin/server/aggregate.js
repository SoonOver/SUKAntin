const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const ORDER_STATUSES = ['MENUNGGU_PERSETUJUAN', 'DITERIMA', 'DIPROSES', 'SIAP', 'SELESAI', 'DIBATALKAN'];
const ACTIVE_STATUSES = new Set(['MENUNGGU_PERSETUJUAN', 'DITERIMA', 'DIPROSES', 'SIAP']);
const FINAL_STATUSES = new Set(['SELESAI', 'DIBATALKAN']);
const STATUS_LABELS = {
  MENUNGGU_PERSETUJUAN: 'Menunggu',
  DITERIMA: 'Diterima',
  DIPROSES: 'Diproses',
  SIAP: 'Siap diambil',
  SELESAI: 'Selesai',
  DIBATALKAN: 'Dibatalkan',
};
const PAYMENT_LABELS = { BELUM_LUNAS: 'Belum lunas', LUNAS: 'Lunas', DIKEMBALIKAN: 'Dikembalikan' };
const DIGITAL_METHODS = new Set(['QRIS', 'TRANSFER_VA']);

const toDate = (value) => {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
};

const amount = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

export const startOfDayWIB = (now = new Date()) => {
  const base = toDate(now) || new Date();
  const shifted = new Date(base.getTime() + WIB_OFFSET_MS);
  shifted.setUTCHours(0, 0, 0, 0);
  return new Date(shifted.getTime() - WIB_OFFSET_MS);
};

export const isTodayWIB = (value, now = new Date()) => {
  const date = toDate(value);
  if (!date) return false;
  const start = startOfDayWIB(now).getTime();
  return date.getTime() >= start && date.getTime() < start + DAY_MS;
};

export const buildKpis = (orders = [], now = new Date()) => {
  const list = Array.isArray(orders) ? orders : [];
  const validToday = list.filter((order) => isTodayWIB(order.created_at, now) && order.status !== 'DIBATALKAN');
  return {
    active: list.filter((order) => ACTIVE_STATUSES.has(order.status)).length,
    waiting: list.filter((order) => order.status === 'MENUNGGU_PERSETUJUAN').length,
    ready: list.filter((order) => order.status === 'SIAP').length,
    unpaidTotal: list
      .filter((order) => order.status !== 'DIBATALKAN' && order.payment_status !== 'LUNAS')
      .reduce((sum, order) => sum + amount(order.total), 0),
    todayValue: validToday.reduce((sum, order) => sum + amount(order.total), 0),
    paidToday: validToday
      .filter((order) => order.payment_status === 'LUNAS')
      .reduce((sum, order) => sum + amount(order.total), 0),
  };
};

const buildEdges = (events, now) => {
  const byOrder = new Map();
  for (const event of Array.isArray(events) ? events : []) {
    const status = event?.status;
    const orderId = event?.order_id || event?.orderId;
    if (!ORDER_STATUSES.includes(status) || !orderId) continue;
    if (!isTodayWIB(event.created_at || event.at, now)) continue;
    const time = toDate(event.created_at || event.at)?.getTime() ?? 0;
    if (!byOrder.has(orderId)) byOrder.set(orderId, []);
    byOrder.get(orderId).push({ status, time });
  }
  const counts = new Map();
  for (const rows of byOrder.values()) {
    rows.sort((a, b) => a.time - b.time);
    for (let i = 1; i < rows.length; i += 1) {
      if (rows[i - 1].status === rows[i].status) continue;
      const key = `${rows[i - 1].status}->${rows[i].status}`;
      counts.set(key, (counts.get(key) || 0) + 1);
    }
  }
  return [...counts.entries()].map(([key, count]) => {
    const [from, to] = key.split('->');
    return { from, to, count };
  });
};

export const buildFlow = (orders = [], events = [], now = new Date()) => {
  const list = Array.isArray(orders) ? orders : [];
  const orderNodes = ORDER_STATUSES.map((status) => {
    const matching = list.filter((order) => order.status === status);
    const count = ACTIVE_STATUSES.has(status)
      ? matching.length
      : matching.filter((order) => isTodayWIB(order.created_at, now)).length;
    return { id: status, label: STATUS_LABELS[status], count };
  });
  const paymentNodes = Object.keys(PAYMENT_LABELS).map((status) => ({
    id: status,
    label: PAYMENT_LABELS[status],
    count: list.filter((order) => (order.payment_status || 'BELUM_LUNAS') === status).length,
  }));
  return { orderNodes, paymentNodes, edges: buildEdges(events, now), empty: list.length === 0 };
};

const minutesSince = (value, now) => {
  const date = toDate(value);
  const base = toDate(now);
  return date && base ? Math.max(0, Math.floor((base.getTime() - date.getTime()) / 60000)) : 0;
};

export const buildExceptions = (orders = [], payments = [], stalls = [], profiles = [], now = new Date()) => {
  const out = [];
  const seen = new Set();
  const push = (entry) => {
    if (seen.has(entry.id)) return;
    seen.add(entry.id);
    out.push(entry);
  };

  for (const order of Array.isArray(orders) ? orders : []) {
    const age = minutesSince(order.created_at, now);
    if (order.status === 'MENUNGGU_PERSETUJUAN' && age > 15) {
      push({ id: `wait-${order.id}`, level: 'warning', title: `Pesanan ${order.order_code || order.id} menunggu ${age} menit`, detail: 'Belum dikonfirmasi kantin.', orderId: order.id });
    }
  }

  for (const order of Array.isArray(orders) ? orders : []) {
    const age = minutesSince(order.created_at, now);
    const digital = DIGITAL_METHODS.has(order.payment_method);
    if (digital && order.payment_status !== 'LUNAS' && !FINAL_STATUSES.has(order.status) && age > 30) {
      push({ id: `unpaid-${order.id}`, level: 'critical', title: `Pembayaran ${order.order_code || order.id} belum lunas ${age} menit`, detail: 'Pesanan digital tanpa pembayaran.', orderId: order.id });
    }
  }

  for (const payment of Array.isArray(payments) ? payments : []) {
    const age = minutesSince(payment.created_at, now);
    if (payment.status === 'PENDING' && age > 15) {
      push({ id: `payment-${payment.id}`, level: 'warning', title: `Pembayaran ${payment.order_id} menggantung ${age} menit`, detail: 'Transaksi Midtrans belum selesai.' });
    }
  }

  const sellerStalls = new Set((Array.isArray(profiles) ? profiles : [])
    .filter((profile) => profile.role === 'penjual' && profile.stall_id)
    .map((profile) => profile.stall_id));
  for (const stall of Array.isArray(stalls) ? stalls : []) {
    if (!sellerStalls.has(stall.id)) {
      push({ id: `noseller-${stall.id}`, level: 'warning', title: `${stall.name || stall.id} belum punya penjual`, detail: 'Tidak ada akun penjual yang terhubung.' });
    }
  }

  return out;
};

export const summarizeRelations = (stalls = [], menuItems = [], orders = []) => {
  const nodes = [];
  const edges = [];
  const menuCount = new Map();
  for (const item of Array.isArray(menuItems) ? menuItems : []) {
    menuCount.set(item.stall, (menuCount.get(item.stall) || 0) + 1);
  }

  for (const stall of Array.isArray(stalls) ? stalls : []) {
    nodes.push({ id: `kantin-${stall.id}`, kind: 'kantin', label: stall.name || stall.id, stallId: stall.id });
    const menus = menuCount.get(stall.id) || 0;
    nodes.push({ id: `menu-${stall.id}`, kind: 'menu', label: `Menu ${stall.name || stall.id}`, count: menus, stallId: stall.id });
    edges.push({ from: `kantin-${stall.id}`, to: `menu-${stall.id}`, count: menus });
  }

  for (const order of Array.isArray(orders) ? orders : []) {
    const stall = order.stall_id || (Array.isArray(order.stall_ids) ? order.stall_ids[0] : null);
    if (!stall) continue;
    const status = order.status || 'MENUNGGU_PERSETUJUAN';
    const nodeId = `order-${stall}-${status}`;
    let node = nodes.find((entry) => entry.id === nodeId);
    if (!node) {
      node = { id: nodeId, kind: 'order', label: STATUS_LABELS[status] || status, count: 0, stallId: stall, status };
      nodes.push(node);
    }
    node.count += 1;
    const edge = edges.find((entry) => entry.from === `kantin-${stall}` && entry.to === nodeId);
    if (edge) edge.count += 1;
    else edges.push({ from: `kantin-${stall}`, to: nodeId, count: 1 });
  }

  return { nodes, edges };
};
