import { expect, test } from 'vitest';
import { filterOrdersForNode, layoutFlow } from '../admin/src/lib/flow-layout.js';

const flow = {
  orderNodes: [
    { id: 'MENUNGGU_PERSETUJUAN', label: 'Menunggu', count: 2 },
    { id: 'DITERIMA', label: 'Diterima', count: 1 },
  ],
  paymentNodes: [{ id: 'BELUM_LUNAS', label: 'Belum lunas', count: 3 }],
  edges: [{ from: 'MENUNGGU_PERSETUJUAN', to: 'DITERIMA', count: 4 }],
  empty: false,
};

test('layout memetakan node status ke posisi tetap dan edge ke id', () => {
  const { nodes, edges } = layoutFlow(flow);
  expect(nodes.find((n) => n.id === 'MENUNGGU_PERSETUJUAN').position).toEqual({ x: 0, y: 0 });
  expect(nodes.find((n) => n.id === 'DITERIMA').position.x).toBeGreaterThan(0);
  expect(edges[0]).toMatchObject({ source: 'MENUNGGU_PERSETUJUAN', target: 'DITERIMA', label: '4' });
});

test('data kosong tetap menghasilkan node dengan count 0, bukan kanvas blank', () => {
  const { nodes } = layoutFlow({ orderNodes: [], paymentNodes: [], edges: [], empty: true });
  expect(nodes.some((n) => n.data.count === 0)).toBe(true);
});

test('filter node status mencakup semua kantin, node relasi menyaring kantin', () => {
  const orders = [
    { id: '1', stallId: 'A', status: 'DITERIMA' },
    { id: '2', stallId: 'B', status: 'DITERIMA' },
    { id: '3', stallId: 'A', status: 'SIAP' },
  ];
  expect(filterOrdersForNode(orders, { kind: 'order', status: 'DITERIMA' }).map((o) => o.id)).toEqual(['1', '2']);
  expect(filterOrdersForNode(orders, { kind: 'order', stallId: 'A', status: 'DITERIMA' }).map((o) => o.id)).toEqual(['1']);
  expect(filterOrdersForNode(orders, { kind: 'kantin', stallId: 'A' }).map((o) => o.id)).toEqual(['1', '3']);
  expect(filterOrdersForNode(orders, { kind: 'menu', stallId: 'B' }).map((o) => o.id)).toEqual(['2']);
  expect(filterOrdersForNode(orders, { kind: 'lain' })).toEqual([]);
});
