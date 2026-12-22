import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { api } from '../lib/api.js';
import { dateTime } from '../lib/format.js';

const EMPTY_ACCOUNT = { email: '', password: '', stallId: '', displayName: '' };

const ERROR_LABEL = {
  EMAIL_TIDAK_VALID: 'Email tidak valid.',
  PASSWORD_TIDAK_VALID: 'Password minimal 8 karakter.',
  KANTIN_TIDAK_VALID: 'Pilih kantin yang valid.',
  KANTIN_TIDAK_ADA: 'Kantin tidak ditemukan.',
  KANTIN_SUDAH_PUNYA_PENJUAL: 'Kantin itu sudah punya penjual.',
  EMAIL_SUDAH_TERDAFTAR: 'Email sudah terdaftar sebagai akun.',
  AKUN_GAGAL_DIBUAT: 'Akun gagal dibuat. Coba lagi.',
  PROFIL_GAGAL_DIPERBARUI: 'Akun gagal disiapkan dan sudah dibatalkan. Coba lagi.',
  AKUN_TIDAK_ADA: 'Akun penjual tidak ditemukan.',
  AKUN_GAGAL_DIPERBARUI: 'Akun gagal diperbarui.',
  TIDAK_TERHUBUNG: 'Tidak bisa menghubungi server admin.',
};

const generatePassword = () => {
  const random = globalThis.crypto?.randomUUID?.() || `${Math.random()}`;
  return random.replace(/-/g, '').slice(0, 12);
};

export function Accounts() {
  const [accounts, setAccounts] = useState([]);
  const [stalls, setStalls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState(null);
  const [relink, setRelink] = useState(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [credentials, setCredentials] = useState(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [accountResult, stallResult] = await Promise.all([
      api('/api/admin/akun'),
      api('/api/admin/kantin'),
    ]);
    if (accountResult.error || stallResult.error) setError(accountResult.error || stallResult.error);
    else {
      setAccounts(Array.isArray(accountResult.data) ? accountResult.data : []);
      setStalls(Array.isArray(stallResult.data) ? stallResult.data : []);
      setError('');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- muat data eksternal saat mount
    load();
  }, [load]);

  const setField = (key, value) => setForm((previous) => ({ ...previous, [key]: value }));

  const submitCreate = async (event) => {
    event.preventDefault();
    if (!form || busy) return;
    setBusy(true);
    setFormError('');
    const result = await api('/api/admin/akun', { method: 'POST', body: form });
    setBusy(false);
    if (result.error) {
      setFormError(ERROR_LABEL[result.error] || `Gagal membuat akun (${result.error}).`);
      return;
    }
    setCredentials({ email: form.email, password: form.password, stallId: form.stallId });
    setForm(null);
    await load();
  };

  const submitRelink = async (event) => {
    event.preventDefault();
    if (!relink || busy) return;
    setBusy(true);
    setFormError('');
    const result = await api(`/api/admin/akun/${encodeURIComponent(relink.userId)}`, {
      method: 'PATCH',
      body: { stallId: relink.stallId },
    });
    setBusy(false);
    if (result.error) {
      setFormError(ERROR_LABEL[result.error] || `Gagal memperbarui akun (${result.error}).`);
      return;
    }
    setRelink(null);
    await load();
  };

  const copyCredentials = async () => {
    if (!credentials) return;
    try {
      await navigator.clipboard.writeText(`Email: ${credentials.email}\nPassword: ${credentials.password}`);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="admin-page">
      <header className="page-head">
        <div>
          <h1>Akun Penjual</h1>
          <p className="admin-muted">Akun yang bisa masuk ke dashboard penjual.</p>
        </div>
        <div className="page-head-actions">
          <button className="ghost-button" type="button" onClick={() => { setFormError(''); setForm({ ...EMPTY_ACCOUNT }); }}>Buat akun penjual</button>
        </div>
      </header>

      {error && (
        <div className="admin-error" role="alert">
          Gagal memuat akun ({error}).
          <button type="button" onClick={load}>Coba lagi</button>
        </div>
      )}

      <div className="table-wrap">
        <table className="admin-table">
          <thead>
            <tr><th>Email</th><th>Nama tampilan</th><th>Kantin</th><th>Dibuat</th><th>Status</th><th aria-label="Aksi" /></tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="table-empty">Memuat akun…</td></tr>
            ) : accounts.length === 0 ? (
              <tr><td colSpan={6} className="table-empty">Belum ada akun penjual.</td></tr>
            ) : accounts.map((account) => (
              <tr key={account.userId}>
                <td><b>{account.email || '—'}</b></td>
                <td>{account.displayName || '—'}</td>
                <td>{account.stallId || '—'}</td>
                <td>{account.createdAt ? dateTime(account.createdAt) : '—'}</td>
                <td>{account.stallId ? <span className="pill">Aktif</span> : <span className="pill pill-muted">Tanpa kantin</span>}</td>
                <td><button className="link-button" type="button" onClick={() => { setFormError(''); setRelink({ userId: account.userId, email: account.email, stallId: account.stallId }); }}>Pindah kantin</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {form && (
        <div className="drawer-scrim" onMouseDown={(event) => { if (event.target === event.currentTarget) setForm(null); }}>
          <form className="form-drawer" onSubmit={submitCreate} aria-label="Form akun penjual">
            <header>
              <h2>Buat akun penjual</h2>
              <button type="button" onClick={() => setForm(null)} aria-label="Tutup"><X size={17} /></button>
            </header>
            <div className="form-grid">
              <label className="field field-wide">
                <span>Email</span>
                <input type="email" value={form.email} required onChange={(event) => setField('email', event.target.value)} />
              </label>
              <label className="field field-wide">
                <span>Password</span>
                <span className="color-field">
                  <input value={form.password} minLength={8} required onChange={(event) => setField('password', event.target.value)} />
                  <button className="ghost-button" type="button" onClick={() => setField('password', generatePassword())}>Acak</button>
                </span>
              </label>
              <label className="field">
                <span>Kantin</span>
                <select value={form.stallId} required onChange={(event) => setField('stallId', event.target.value)}>
                  <option value="">Pilih kantin</option>
                  {stalls.map((stall) => <option key={stall.id} value={stall.id}>{stall.id} · {stall.name}</option>)}
                </select>
              </label>
              <label className="field">
                <span>Nama tampilan</span>
                <input value={form.displayName} maxLength={80} onChange={(event) => setField('displayName', event.target.value)} />
              </label>
            </div>
            {formError && <p className="login-error" role="alert">{formError}</p>}
            <div className="form-actions">
              <button className="ghost-button" type="button" onClick={() => setForm(null)} disabled={busy}>Batal</button>
              <button className="button-primary form-submit" type="submit" disabled={busy}>{busy ? 'Membuat…' : 'Buat akun'}</button>
            </div>
          </form>
        </div>
      )}

      {relink && (
        <div className="drawer-scrim" onMouseDown={(event) => { if (event.target === event.currentTarget) setRelink(null); }}>
          <form className="form-drawer" onSubmit={submitRelink} aria-label="Form pindah kantin">
            <header>
              <h2>Pindah kantin</h2>
              <button type="button" onClick={() => setRelink(null)} aria-label="Tutup"><X size={17} /></button>
            </header>
            <p className="admin-muted">{relink.email}</p>
            <label className="field">
              <span>Kantin</span>
              <select value={relink.stallId} onChange={(event) => setRelink((previous) => ({ ...previous, stallId: event.target.value }))}>
                <option value="">Tanpa kantin</option>
                {stalls.map((stall) => <option key={stall.id} value={stall.id}>{stall.id} · {stall.name}</option>)}
              </select>
            </label>
            {formError && <p className="login-error" role="alert">{formError}</p>}
            <div className="form-actions">
              <button className="ghost-button" type="button" onClick={() => setRelink(null)} disabled={busy}>Batal</button>
              <button className="button-primary form-submit" type="submit" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan'}</button>
            </div>
          </form>
        </div>
      )}

      {credentials && (
        <div className="drawer-scrim is-center" onMouseDown={(event) => { if (event.target === event.currentTarget) setCredentials(null); }}>
          <div className="modal-card" role="dialog" aria-label="Kredensial akun baru">
            <div className="modal-icon"><Check size={20} /></div>
            <h2>Akun berhasil dibuat</h2>
            <p>Simpan sekarang, password tidak bisa dilihat lagi.</p>
            <dl className="credential-list">
              <dt>Email</dt><dd>{credentials.email}</dd>
              <dt>Password</dt><dd><code>{credentials.password}</code></dd>
              <dt>Kantin</dt><dd>{credentials.stallId}</dd>
            </dl>
            <div className="form-actions">
              <button className="ghost-button" type="button" onClick={copyCredentials}>{copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Tersalin' : 'Salin'}</button>
              <button className="button-primary form-submit" type="button" onClick={() => { setCredentials(null); setCopied(false); }}>Selesai</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
