import { expect, test } from 'vitest';
import { layoutRelations } from '../admin/src/lib/flow-layout.js';

test('relasi mengagregasi menu dan pesanan per kantin', () => {
  const relations = {
    nodes: [{ id: 'kantin-A', label: 'Kantin A', kind: 'kantin' }],
    edges: [{ from: 'kantin-A', to: 'menu-A', count: 7 }, { from: 'kantin-A', to: 'order-A-DITERIMA', count: 2 }],
  };
  const { nodes, edges } = layoutRelations(relations);
  expect(nodes.find((n) => n.id === 'kantin-A')).toBeTruthy();
  expect(edges.find((e) => e.target === 'menu-A').label).toBe('7');
});
