import { useState } from 'react';
import { api } from '../lib/api.js';

export function Login({ fetcher = api, onSuccess }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    const result = await fetcher('/api/login', { method: 'POST', body: { password } });
    setBusy(false);
    if (result.error) {
      setError(result.error === 'TERLALU_BANYAK_PERCOBAAN'
        ? 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.'
        : 'Kata sandi salah.');
      return;
    }
    onSuccess?.();
  };

  return (
    <div className="login-screen">
      <form className="login-card" onSubmit={submit}>
        <div className="login-brand">SUK<span>Antin</span><small>Admin console</small></div>
        <h1>Masuk sebagai operator</h1>
        <p>Kelola kantin, akun penjual, dan pantau alur pesanan.</p>
        <div className="field">
          <label htmlFor="admin-password">Kata sandi</label>
          <input
            id="admin-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
          />
        </div>
        {error && <p className="login-error" role="alert">{error}</p>}
        <button className="button-primary" type="submit" disabled={busy}>
          {busy ? 'Memeriksa...' : 'Masuk'}
        </button>
        <p className="login-foot">Hanya untuk operator SUKAntin.</p>
      </form>
    </div>
  );
}
