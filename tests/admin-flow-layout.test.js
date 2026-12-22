import { expect, test } from 'vitest';
import { layoutFlow } from '../admin/src/lib/flow-layout.js';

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
