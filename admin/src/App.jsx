import { useEffect, useState } from 'react';
import { AppShell } from './components/AppShell.jsx';
import { api, checkSession } from './lib/api.js';
import { Accounts } from './pages/Accounts.jsx';
import { Canteens } from './pages/Canteens.jsx';
import { Login } from './pages/Login.jsx';
import { Orders } from './pages/Orders.jsx';
import { Overview } from './pages/Overview.jsx';

const TITLES = { overview: 'Ringkasan', canteens: 'Kantin', accounts: 'Akun Penjual', orders: 'Pesanan' };

export function App() {
  const [page, setPage] = useState('overview');
  const [session, setSession] = useState('checking');

  // Cookie sesi bertahan 12 jam; pulihkan setelah reload alih-alih memaksa login ulang.
  useEffect(() => {
    let alive = true;
    checkSession().then((ok) => { if (alive) setSession(ok ? 'in' : 'out'); });
    return () => { alive = false; };
  }, []);

  const logout = async () => {
    await api('/api/logout', { method: 'POST' });
    setSession('out');
    setPage('overview');
  };

  if (session === 'checking') {
    return <div className="login-screen"><p className="admin-muted">Memeriksa sesi…</p></div>;
  }

  if (session === 'out') return <Login onSuccess={() => setSession('in')} />;

  const renderPage = () => {
    if (page === 'overview') return <Overview />;
    if (page === 'canteens') return <Canteens />;
    if (page === 'accounts') return <Accounts />;
    if (page === 'orders') return <Orders />;
    return (
      <section className="admin-page">
        <h1>{TITLES[page] || 'Ringkasan'}</h1>
        <p className="admin-muted">Halaman ini segera diisi.</p>
      </section>
    );
  };

  return (
    <AppShell page={page} onNavigate={setPage} onLogout={logout}>
      {renderPage()}
    </AppShell>
  );
}
