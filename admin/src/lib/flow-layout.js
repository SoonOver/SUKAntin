const ORDER_SEQUENCE = ['MENUNGGU_PERSETUJUAN', 'DITERIMA', 'DIPROSES', 'SIAP', 'SELESAI'];
const ORDER_LABELS = {
  MENUNGGU_PERSETUJUAN: 'Menunggu',
  DITERIMA: 'Diterima',
  DIPROSES: 'Diproses',
  SIAP: 'Siap diambil',
  SELESAI: 'Selesai',
  DIBATALKAN: 'Dibatalkan',
};
const PAYMENT_SEQUENCE = ['BELUM_LUNAS', 'LUNAS', 'DIKEMBALIKAN'];
const PAYMENT_LABELS = { BELUM_LUNAS: 'Belum lunas', LUNAS: 'Lunas', DIKEMBALIKAN: 'Dikembalikan' };
const GAP_X = 190;

export const layoutFlow = (flow = {}) => {
  const orderById = new Map((Array.isArray(flow.orderNodes) ? flow.orderNodes : []).map((node) => [node.id, node]));
  const paymentById = new Map((Array.isArray(flow.paymentNodes) ? flow.paymentNodes : []).map((node) => [node.id, node]));
  const nodes = [];

  ORDER_SEQUENCE.forEach((id, index) => {
    const source = orderById.get(id);
    nodes.push({
      id,
      type: 'status',
      position: { x: index * GAP_X, y: 0 },
      data: { label: source?.label || ORDER_LABELS[id], count: source?.count || 0, status: id },
    });
  });

  const cancelled = orderById.get('DIBATALKAN');
  nodes.push({
    id: 'DIBATALKAN',
    type: 'status',
    position: { x: GAP_X, y: 132 },
    data: { label: cancelled?.label || ORDER_LABELS.DIBATALKAN, count: cancelled?.count || 0, status: 'DIBATALKAN' },
  });

  PAYMENT_SEQUENCE.forEach((id, index) => {
    const source = paymentById.get(id);
    nodes.push({
      id: `pay-${id}`,
      type: 'status',
      position: { x: index * GAP_X, y: 272 },
      data: { label: source?.label || PAYMENT_LABELS[id], count: source?.count || 0, status: id },
    });
  });

  const edges = (Array.isArray(flow.edges) ? flow.edges : []).map((edge) => ({
    id: `${edge.from}-${edge.to}`,
    source: edge.from,
    target: edge.to,
    label: String(edge.count),
    type: 'smoothstep',
  }));

  return { nodes, edges, empty: flow.empty !== false };
};
