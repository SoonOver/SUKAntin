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

export const filterOrdersForNode = (orders = [], data = {}) => (Array.isArray(orders) ? orders : []).filter((order) => {
  if (data.kind === 'kantin' || data.kind === 'menu') return Boolean(data.stallId) && order.stallId === data.stallId;
  if (data.kind === 'order') return order.status === data.status && (!data.stallId || order.stallId === data.stallId);
  return false;
});

export const layoutRelations = (relations = {}) => {
  const sourceNodes = Array.isArray(relations.nodes) ? relations.nodes : [];
  const sourceEdges = Array.isArray(relations.edges) ? relations.edges : [];
  const columns = {
    kantin: sourceNodes.filter((node) => node.kind === 'kantin'),
    menu: sourceNodes.filter((node) => node.kind === 'menu'),
    order: sourceNodes.filter((node) => node.kind === 'order'),
  };
  const spacing = { kantin: 150, menu: 110, order: 90 };
  const x = { kantin: 0, menu: 280, order: 560 };

  const nodes = Object.entries(columns).flatMap(([kind, list]) => list.map((node, index) => ({
    id: node.id,
    type: 'relation',
    position: { x: x[kind], y: index * spacing[kind] },
    data: { label: node.label, kind, count: node.count ?? null, stallId: node.stallId, status: node.status },
  })));

  const edges = sourceEdges.map((edge) => ({
    id: `${edge.from}-${edge.to}`,
    source: edge.from,
    target: edge.to,
    label: String(edge.count),
    type: 'smoothstep',
  }));

  return { nodes, edges };
};
