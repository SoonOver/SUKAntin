import { useCallback, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { api } from '../lib/api.js';

const EMPTY = {
  id: '', name: '', category: '', tagline: '', hours: '',
  estimate: 10, queue: 0, color: '#D9470F', emoji: '🍽️', image: '',
};

const ERROR_LABEL = {
  KANTIN_TIDAK_VALID: 'Data kantin tidak valid. Periksa ID dan nama.',
  KANTIN_TIDAK_ADA: 'Kantin tidak ditemukan. Muat ulang daftar.',
  KANTIN_SUDAH_ADA: 'ID kantin sudah dipakai. Pilih ID lain.',
  KANTIN_GAGAL_DISIMPAN: 'Kantin gagal disimpan. Coba lagi.',
  TIDAK_TERHUBUNG: 'Tidak bisa menghubungi server admin.',
};

export function Canteens() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const result = await api('/api/admin/kantin');
    if (result.error) setError(result.error);
    else {
      setRows(Array.isArray(result.data) ? result.data : []);
      setError('');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- muat data eksternal saat mount
    load();
  }, [load]);

  const openCreate = () => {
    setFormError('');
    setForm({ create: true, data: { ...EMPTY, id: '' } });
  };

  const openEdit = (row) => {
    setFormError('');
    setForm({ create: false, data: { ...EMPTY, ...row } });
  };

  const setField = (key, value) => setForm((previous) => ({
    ...previous,
    data: { ...previous.data, [key]: value },
  }));

  const save = async (event) => {
    event.preventDefault();
    if (!form || saving) return;
    setSaving(true);
    setFormError('');
    const { create, data } = form;
    const result = create
      ? await api('/api/admin/kantin', { method: 'POST', body: data })
      : await api(`/api/admin/kantin/${encodeURIComponent(data.id)}`, { method: 'PATCH', body: data });
    setSaving(false);
    if (result.error) {
      setFormError(ERROR_LABEL[result.error] || `Gagal menyimpan (${result.error}).`);
      return;
    }
    setForm(null);
    await load();
  };

  return (
    <div className="admin-page">
      <header className="page-head">
        <div>
          <h1>Kantin</h1>
          <p className="admin-muted">Kelola seluruh kantin kampus.</p>
        </div>
        <div className="page-head-actions">
          <button className="ghost-button" type="button" onClick={openCreate}>Tambah kantin</button>
        </div>
      </header>

      {error && (
        <div className="admin-error" role="alert">
          Gagal memuat kantin ({error}).
          <button type="button" onClick={load}>Coba lagi</button>
        </div>
      )}

      <div className="table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>ID</th><th>Nama</th><th>Kategori</th>
              <th className="num">Rating</th><th className="num">Antrean</th><th className="num">Pesanan aktif</th>
              <th>Jam</th><th className="num">Menu</th><th aria-label="Aksi" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={9} className="table-empty">Memuat kantin…</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={9} className="table-empty">Belum ada kantin.</td></tr>
            ) : rows.map((row) => (
              <tr key={row.id}>
                <td><span className="mono">{row.id}</span></td>
                <td><b>{row.name}</b>{row.tagline && <small>{row.tagline}</small>}</td>
                <td>{row.category || '—'}</td>
                <td className="num">{row.rating ?? '—'}</td>
                <td className="num">{row.queue ?? 0}</td>
                <td className="num">{row.activeOrders}</td>
                <td>{row.hours || '—'}</td>
                <td className="num">{row.availableCount}/{row.menuCount}</td>
                <td><button className="link-button" type="button" onClick={() => openEdit(row)}>Ubah</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {form && (
        <div className="drawer-scrim" onMouseDown={(event) => { if (event.target === event.currentTarget) setForm(null); }}>
          <form className="form-drawer" onSubmit={save} aria-label="Form kantin">
            <header>
              <h2>{form.create ? 'Tambah kantin' : `Ubah ${form.data.id}`}</h2>
              <button type="button" onClick={() => setForm(null)} aria-label="Tutup"><X size={17} /></button>
            </header>

            <div className="form-grid">
              <label className="field">
                <span>ID kantin</span>
                <input value={form.data.id} maxLength={10} disabled={!form.create} required
                  onChange={(event) => setField('id', event.target.value.toUpperCase())} />
              </label>
              <label className="field">
                <span>Nama</span>
                <input value={form.data.name} maxLength={80} required onChange={(event) => setField('name', event.target.value)} />
              </label>
              <label className="field">
                <span>Kategori</span>
                <input value={form.data.category} maxLength={120} onChange={(event) => setField('category', event.target.value)} />
              </label>
              <label className="field">
                <span>Tagline</span>
                <input value={form.data.tagline} maxLength={160} onChange={(event) => setField('tagline', event.target.value)} />
              </label>
              <label className="field">
                <span>Jam buka</span>
                <input value={form.data.hours} maxLength={60} placeholder="07.00–16.00" onChange={(event) => setField('hours', event.target.value)} />
              </label>
              <label className="field">
                <span>Estimasi antar (menit)</span>
                <input type="number" min="1" max="240" value={form.data.estimate} onChange={(event) => setField('estimate', event.target.value)} />
              </label>
              <label className="field">
                <span>Antrean tampil</span>
                <input type="number" min="0" max="999" value={form.data.queue} onChange={(event) => setField('queue', event.target.value)} />
              </label>
              <label className="field">
                <span>Warna</span>
                <span className="color-field">
                  <input type="color" value={form.data.color} onChange={(event) => setField('color', event.target.value)} />
                  <code>{form.data.color}</code>
                </span>
              </label>
              <label className="field">
                <span>Emoji</span>
                <input value={form.data.emoji} maxLength={8} onChange={(event) => setField('emoji', event.target.value)} />
              </label>
              <label className="field field-wide">
                <span>URL gambar</span>
                <input value={form.data.image} maxLength={300} placeholder="/images/stall-nasi.jpg" onChange={(event) => setField('image', event.target.value)} />
              </label>
            </div>

            {formError && <p className="login-error" role="alert">{formError}</p>}

            <div className="form-actions">
              <button className="ghost-button" type="button" onClick={() => setForm(null)} disabled={saving}>Batal</button>
              <button className="button-primary form-submit" type="submit" disabled={saving}>{saving ? 'Menyimpan…' : 'Simpan'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
