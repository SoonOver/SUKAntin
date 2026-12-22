import { describe, expect, test } from 'vitest';
import { buildExceptions, buildFlow, buildKpis, isTodayWIB, startOfDayWIB, summarizeRelations } from '../admin/server/aggregate.js';

const now = new Date('2026-12-22T05:00:00Z'); // 12.00 WIB
const orders = [
  { id: 'o1', stall_id: 'A', status: 'DITERIMA', payment_status: 'BELUM_LUNAS', total: 15000, created_at: '2026-12-22T02:00:00Z' },
  { id: 'o2', stall_id: 'A', status: 'SELESAI', payment_status: 'LUNAS', total: 20000, created_at: '2026-12-22T03:00:00Z' },
  { id: 'o3', stall_id: 'B', status: 'DIBATALKAN', payment_status: 'BELUM_LUNAS', total: 9000, created_at: '2026-12-22T04:00:00Z' },
];

describe('waktu WIB', () => {
  test('hari dimulai 00.00 WIB', () => {
    expect(startOfDayWIB(now).toISOString()).toBe('2026-12-21T17:00:00.000Z');
  });

  test('pesanan 23.59 WIB tetap hari yang sama', () => {
    expect(isTodayWIB('2026-12-22T16:59:00Z', now)).toBe(true);
    expect(isTodayWIB('2026-12-22T17:01:00Z', now)).toBe(false);
  });
});

describe('KPI dan diagram', () => {
  test('KPI memisahkan nilai pesanan dan uang diterima', () => {
    expect(buildKpis(orders, now)).toMatchObject({ active: 1, unpaidTotal: 15000, todayValue: 35000, paidToday: 20000 });
  });

  test('node final hanya menghitung hari ini dan diagram kosong punya flag', () => {
    const flow = buildFlow(orders, [], now);
    expect(flow.orderNodes.find((node) => node.id === 'SELESAI').count).toBe(1);
    expect(flow.orderNodes.find((node) => node.id === 'DITERIMA').count).toBe(1);
    expect(flow.empty).toBe(false);
    expect(buildFlow([], [], now).empty).toBe(true);
  });

  test('500 pesanan tetap menghasilkan node terbatas', () => {
    const many = Array.from({ length: 500 }, (_, i) => ({
      id: `m${i}`,
      status: i % 2 ? 'SIAP' : 'DITERIMA',
      payment_status: i % 3 ? 'BELUM_LUNAS' : 'LUNAS',
      total: 1000,
      created_at: new Date(now.getTime() - i * 60000).toISOString(),
    }));
    const flow = buildFlow(many, [], now);
    expect(flow.orderNodes.length).toBeLessThanOrEqual(6);
    expect(flow.orderNodes.reduce((n, node) => n + node.count, 0)).toBeGreaterThan(0);
  });

  test('edge alur dihitung dari urutan status per pesanan', () => {
    const events = [
      { order_id: 'o1', status: 'MENUNGGU_PERSETUJUAN', created_at: '2026-12-22T01:00:00Z' },
      { order_id: 'o1', status: 'DITERIMA', created_at: '2026-12-22T01:05:00Z' },
      { order_id: 'o1', status: 'DIPROSES', created_at: '2026-12-22T01:10:00Z' },
    ];
    const flow = buildFlow(orders, events, now);
    expect(flow.edges.find((edge) => edge.from === 'MENUNGGU_PERSETUJUAN' && edge.to === 'DITERIMA').count).toBe(1);
    expect(flow.edges.find((edge) => edge.from === 'DITERIMA' && edge.to === 'DIPROSES').count).toBe(1);
  });
});

describe('relasi dan pengecualian', () => {
  test('relasi mengagregasi menu dan pesanan per kantin', () => {
    const relations = summarizeRelations(
      [{ id: 'A', name: 'Kantin A' }],
      [{ id: 'A01', stall: 'A' }, { id: 'A02', stall: 'A' }],
      [{ id: 'o1', stall_id: 'A', status: 'DITERIMA' }],
    );
    expect(relations.nodes.find((node) => node.id === 'kantin-A')).toBeTruthy();
    expect(relations.edges.find((edge) => edge.to === 'menu-A').count).toBe(2);
    expect(relations.edges.find((edge) => edge.to === 'order-A-DITERIMA').count).toBe(1);
  });

  test('pengecualian menandai kantin tanpa penjual', () => {
    const list = buildExceptions([], [], [{ id: 'A', name: 'Kantin A' }], [], now);
    expect(list.some((entry) => entry.title.includes('Kantin A'))).toBe(true);
  });
});
