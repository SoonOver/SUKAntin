const NAV = [
  { id: 'overview', label: 'Ringkasan' },
  { id: 'canteens', label: 'Kantin' },
  { id: 'accounts', label: 'Akun' },
  { id: 'orders', label: 'Pesanan' },
];

export function AppShell({ page, onNavigate, onLogout, children, operator = 'Operator' }) {
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand">SUK<span>Antin</span><small>Admin console</small></div>
        <nav aria-label="Navigasi admin">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              className={page === item.id ? 'active' : ''}
              aria-current={page === item.id ? 'page' : undefined}
              onClick={() => onNavigate(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <div className="admin-sidebar-foot">
          <span>{operator}</span>
          <button type="button" onClick={onLogout}>Keluar</button>
        </div>
      </aside>
      <main className="admin-main">{children}</main>
    </div>
  );
}
