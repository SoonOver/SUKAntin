import { X } from 'lucide-react';
import { rupiah, STATUS_LABEL } from '../lib/format.js';

export function DetailDrawer({ selected, orders = [], onClose }) {
  if (!selected) return null;
  const data = selected.data || {};
  const related = orders.filter((order) => {
    if (data.kind === 'kantin' || data.kind === 'menu') return order.stallId === data.stallId;
    if (data.kind === 'order') return order.stallId === data.stallId && order.status === data.status;
    return false;
  });

  return (
    <aside className="detail-drawer" role="dialog" aria-label="Detail node">
      <header>
        <div>
          <span className="drawer-kind">{data.kind || 'node'}</span>
          <h2>{data.label}</h2>
        </div>
        <button type="button" onClick={onClose} aria-label="Tutup detail"><X size={17} /></button>
      </header>
      {data.count !== null && data.count !== undefined && <p className="admin-muted">{data.count} item terhubung</p>}
      {related.length ? (
        <ul className="drawer-list">
          {related.map((order) => (
            <li key={order.id}>
              <b>{order.code}</b>
              <span>{STATUS_LABEL[order.status] || order.status}</span>
              <small>{STATUS_LABEL[order.paymentStatus] || order.paymentStatus || 'Belum lunas'} · {rupiah(order.total)}</small>
            </li>
          ))}
        </ul>
      ) : <p className="admin-muted">Tidak ada pesanan terkait.</p>}
    </aside>
  );
}
