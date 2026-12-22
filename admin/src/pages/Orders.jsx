import { useCallback, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { api } from '../lib/api.js';
import { dateTime, rupiah, STATUS_LABEL } from '../lib/format.js';

const ORDER_STATUSES = ['MENUNGGU_PERSETUJUAN', 'DITERIMA', 'DIPROSES', 'SIAP', 'SELESAI', 'DIBATALKAN'];
const PAYMENT_STATUSES = ['BELUM_LUNAS', 'LUNAS', 'DIKEMBALIKAN'];

export function Orders() {
  const [rows, setRows] = useState([]);
  const [stalls, setStalls] = useState([]);
  const [filters, setFilters] = useState({ status: '', kantin: '', payment: '', q: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
    const result = await api(`/api/admin/pesanan?${params.toString()}`);
    if (result.error) setError(result.error);
    else {
      setRows(Array.isArray(result.data) ? result.data : []);
      setError('');
    }
    setLoading(false);
  }, [filters]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- muat data eksternal saat filter berubah
    load();
  }, [load]);

  useEffect(() => {
    api('/api/admin/kantin').then((result) => {
      if (!result.error) setStalls(Array.isArray(result.data) ? result.data : []);
    });
  }, []);

  const setFilter = (key, value) => setFilters((previous) => ({ ...previous, [key]: value }));

  const openDetail = async (id) => {
    setDetail({ loading: true, error: '', data: null });
    const result = await api(`/api/admin/pesanan/${encodeURIComponent(id)}`);
    if (result.error) setDetail({ loading: false, error: result.error, data: null });
    else setDetail({ loading: false, error: '', data: result.data });
  };

  const order = detail?.data?.order;
  const lines = Array.isArray(order?.lines) ? order.lines : [];

  return (
    <div className="admin-page">
      <header className="page-head">
        <div>
          <h1>Pesanan</h1>
          <p className="admin-muted">Semua pesanan dan pembayaran dari seluruh kantin.</p>
        </div>
        <div className="page-head-actions">
          <span className="freshness">{rows.length} baris (maks 200)</span>
          <button className="ghost-button" type="button" onClick={load} disabled={loading}>Muat ulang</button>
        </div>
      </header>

      <div className="filter-bar">
        <input aria-label="Cari kode pesanan" placeholder="Cari kode pesanan…" value={filters.q} maxLength={40} onChange={(event) => setFilter('q', event.target.value)} />
        <select aria-label="Filter status pesanan" value={filters.status} onChange={(event) => setFilter('status', event.target.value)}>
          <option value="">Semua status</option>
          {ORDER_STATUSES.map((status) => <option key={status} value={status}>{STATUS_LABEL[status] || status}</option>)}
        </select>
        <select aria-label="Filter kantin" value={filters.kantin} onChange={(event) => setFilter('kantin', event.target.value)}>
          <option value="">Semua kantin</option>
          {stalls.map((stall) => <option key={stall.id} value={stall.id}>{stall.id} · {stall.name}</option>)}
        </select>
        <select aria-label="Filter pembayaran" value={filters.payment} onChange={(event) => setFilter('payment', event.target.value)}>
          <option value="">Semua pembayaran</option>
          {PAYMENT_STATUSES.map((status) => <option key={status} value={status}>{STATUS_LABEL[status] || status}</option>)}
        </select>
      </div>

      {error && (
        <div className="admin-error" role="alert">
          Gagal memuat pesanan ({error}).
          <button type="button" onClick={load}>Coba lagi</button>
        </div>
      )}

      <div className="table-wrap">
        <table className="admin-table">
          <thead>
            <tr><th>Kode</th><th>Waktu</th><th>Kantin</th><th>Status</th><th>Pembayaran</th><th className="num">Total</th></tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="table-empty">Memuat pesanan…</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={6} className="table-empty">Tidak ada pesanan yang cocok.</td></tr>
            ) : rows.map((row) => (
              <tr key={row.id} className="row-clickable" onClick={() => openDetail(row.id)}>
                <td><span className="mono">{row.code}</span></td>
                <td>{dateTime(row.created_at)}</td>
                <td>{row.stall_id || '—'}</td>
                <td>{STATUS_LABEL[row.status] || row.status}</td>
                <td>{STATUS_LABEL[row.payment_status] || row.payment_status || 'Belum lunas'}</td>
                <td className="num">{rupiah(row.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {detail && (
        <div className="drawer-scrim" onMouseDown={(event) => { if (event.target === event.currentTarget) setDetail(null); }}>
          <aside className="form-drawer detail-panel" role="dialog" aria-label="Detail pesanan">
            <header>
              <div>
                <span className="drawer-kind">Detail pesanan</span>
                <h2>{order?.order_code || 'Memuat…'}</h2>
              </div>
              <button type="button" onClick={() => setDetail(null)} aria-label="Tutup"><X size={17} /></button>
            </header>

            {detail.loading && <p className="admin-muted">Memuat detail…</p>}
            {detail.error && <div className="admin-error" role="alert">Gagal memuat detail ({detail.error}).</div>}

            {order && (
              <>
                <dl className="detail-list">
                  <dt>Status</dt><dd>{STATUS_LABEL[order.status] || order.status}</dd>
                  <dt>Pembayaran</dt><dd>{STATUS_LABEL[order.payment_status] || order.payment_status || 'Belum lunas'} · {order.payment_method || '—'}</dd>
                  <dt>Kantin</dt><dd>{order.stall_id || '—'}</dd>
                  <dt>Meja</dt><dd>{order.table_number ? `Meja ${order.table_number}` : 'Tanpa meja'}</dd>
                  <dt>Waktu</dt><dd>{dateTime(order.created_at)}</dd>
                  {order.note && <><dt>Catatan</dt><dd>{order.note}</dd></>}
                </dl>

                <h3 className="detail-heading">Rincian</h3>
                <ul className="detail-lines">
                  {lines.map((line, index) => (
                    <li key={`${line.itemId || line.menu_id || index}-${index}`}>
                      <b>{line.qty}× {line.name || line.itemId || 'Menu'}</b>
                      {line.note && <small>Catatan: {line.note}</small>}
                      <span>{rupiah(Number(line.price || 0) * Number(line.qty || 0))}</span>
                    </li>
                  ))}
                </ul>
                <div className="detail-total"><span>Total</span><strong>{rupiah(order.total)}</strong></div>

                <h3 className="detail-heading">Pembayaran</h3>
                {detail.data.payments.length === 0 ? <p className="admin-muted">Belum ada transaksi pembayaran.</p> : (
                  <ul className="event-list">
                    {detail.data.payments.map((payment) => (
                      <li key={payment.id}>
                        <b>{STATUS_LABEL[payment.status] || payment.status}</b>
                        <span>{payment.method || payment.payment_type || 'Midtrans'} · {rupiah(payment.gross_amount)}</span>
                        <small>{dateTime(payment.created_at)}</small>
                      </li>
                    ))}
                  </ul>
                )}

                <h3 className="detail-heading">Riwayat status</h3>
                {detail.data.events.length === 0 ? <p className="admin-muted">Belum ada riwayat.</p> : (
                  <ul className="event-list">
                    {detail.data.events.map((event) => (
                      <li key={event.id}>
                        <b>{event.action}{event.status ? ` → ${STATUS_LABEL[event.status] || event.status}` : ''}</b>
                        {event.note && <span>{event.note}</span>}
                        <small>{event.actor_role || 'sistem'} · {dateTime(event.created_at)}</small>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
