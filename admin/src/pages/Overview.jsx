import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { clock } from '../lib/format.js';
import { DetailDrawer } from '../components/DetailDrawer.jsx';
import { ExceptionRail } from '../components/ExceptionRail.jsx';
import { FlowDiagram } from '../components/FlowDiagram.jsx';
import { KpiStrip } from '../components/KpiStrip.jsx';
import { RelationDiagram } from '../components/RelationDiagram.jsx';

export function Overview() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [view, setView] = useState('flow');
  const [selected, setSelected] = useState(null);
  const aliveRef = useRef(true);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    const result = await api('/api/admin/overview');
    if (!aliveRef.current) return;
    if (result.error) {
      setError(result.error);
    } else {
      setData(result.data);
      setError('');
      setUpdatedAt(new Date());
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    aliveRef.current = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- muat data eksternal saat mount
    load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') load({ silent: true });
    }, 10000);
    return () => {
      aliveRef.current = false;
      window.clearInterval(timer);
    };
  }, [load]);

  if (loading && !data) {
    return (
      <div className="admin-page">
        <h1>Ringkasan</h1>
        <div className="skeleton-grid"><span /><span /><span /></div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="admin-page">
        <h1>Ringkasan</h1>
        <div className="admin-error" role="alert">
          Gagal memuat ringkasan ({error}).
          <button type="button" onClick={() => load()}>Coba lagi</button>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-page overview-page">
      <header className="page-head">
        <div>
          <h1>Ringkasan</h1>
          <p className="admin-muted">Kondisi seluruh kantin dan pesanan.</p>
        </div>
        <div className="page-head-actions">
          {updatedAt && <span className="freshness">Diperbarui {clock(updatedAt)}</span>}
          <button className="ghost-button" type="button" onClick={() => load()} disabled={loading}>Muat ulang</button>
        </div>
      </header>
      {error && <div className="admin-error" role="alert">Data terakhir gagal diperbarui ({error}).</div>}
      <KpiStrip kpis={data?.kpis} />
      <div className="view-switch" role="group" aria-label="Tampilan diagram">
        <button type="button" aria-pressed={view === 'flow'} className={view === 'flow' ? 'selected' : ''} onClick={() => { setView('flow'); setSelected(null); }}>Alur</button>
        <button type="button" aria-pressed={view === 'relations'} className={view === 'relations' ? 'selected' : ''} onClick={() => { setView('relations'); setSelected(null); }}>Relasi</button>
      </div>
      <div className="overview-grid">
        {view === 'flow' ? <FlowDiagram flow={data?.flow} onSelect={setSelected} /> : <RelationDiagram relations={data?.relations} onSelect={setSelected} />}
        <ExceptionRail items={data?.exceptions || []} />
      </div>
      <DetailDrawer selected={selected} orders={data?.orders || []} onClose={() => setSelected(null)} />
    </div>
  );
}
