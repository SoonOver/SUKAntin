import { rupiah } from '../lib/format.js';

export function KpiStrip({ kpis = {} }) {
  const cards = [
    { id: 'active', label: 'Pesanan aktif', value: kpis.active ?? 0, hint: 'Sedang berjalan' },
    { id: 'waiting', label: 'Menunggu konfirmasi', value: kpis.waiting ?? 0, hint: 'Perlu dicek kantin' },
    { id: 'ready', label: 'Siap diambil', value: kpis.ready ?? 0, hint: 'Menunggu pembeli' },
    { id: 'unpaid', label: 'Belum lunas', value: rupiah(kpis.unpaidTotal), hint: 'Tagihan berjalan' },
    { id: 'today', label: 'Nilai pesanan hari ini', value: rupiah(kpis.todayValue), hint: `Lunas ${rupiah(kpis.paidToday)}` },
  ];
  return (
    <div className="kpi-strip">
      {cards.map((card) => (
        <article className="kpi-card" key={card.id}>
          <span>{card.label}</span>
          <strong>{card.value}</strong>
          <small>{card.hint}</small>
        </article>
      ))}
    </div>
  );
}
