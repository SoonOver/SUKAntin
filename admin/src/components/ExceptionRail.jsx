export function ExceptionRail({ items = [], onSelect }) {
  const shown = items.slice(0, 5);
  return (
    <section className="panel exception-rail" aria-label="Perlu perhatian">
      <div className="panel-head">
        <h2>Perlu perhatian</h2>
        <span className="pill">{items.length}</span>
      </div>
      {items.length === 0 ? (
        <p className="admin-muted">Tidak ada pengecualian. Semua tenang.</p>
      ) : (
        <ul>
          {shown.map((item) => (
            <li key={item.id} className={`level-${item.level}`}>
              <button type="button" onClick={() => onSelect?.(item)}>
                <b>{item.title}</b>
                <small>{item.detail}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
      {items.length > shown.length && <p className="admin-muted">+{items.length - shown.length} lainnya</p>}
    </section>
  );
}
