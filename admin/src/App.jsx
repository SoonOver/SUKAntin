import { useState } from 'react';
import { AppShell } from './components/AppShell.jsx';
import { api } from './lib/api.js';
import { Login } from './pages/Login.jsx';

const TITLES = { overview: 'Ringkasan', canteens: 'Kantin', accounts: 'Akun Penjual', orders: 'Pesanan' };

export function App() {
  const [page, setPage] = useState('overview');
  const [loggedIn, setLoggedIn] = useState(false);

  const logout = async () => {
    await api('/api/logout', { method: 'POST' });
    setLoggedIn(false);
    setPage('overview');
  };

  if (!loggedIn) return <Login onSuccess={() => setLoggedIn(true)} />;

  return (
    <AppShell page={page} onNavigate={setPage} onLogout={logout}>
      <section className="admin-page">
        <h1>{TITLES[page] || 'Ringkasan'}</h1>
        <p className="admin-muted">Halaman ini segera diisi.</p>
      </section>
    </AppShell>
  );
}
