import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Banknote, BarChart3, BatteryFull, BellRing, Check, CheckCircle2, Clock3, CookingPot,
  CreditCard, Eye, EyeOff, History, Inbox, LoaderCircle, Lock, LogIn, LogOut, Mail,
  MapPin, PackageCheck, QrCode, ReceiptText, RefreshCw, ShieldCheck, Signal, Store,
  TriangleAlert, Utensils, Wallet, Wifi, X, XCircle,
} from 'lucide-react';
import {
  DEMO_MODE, fetchMenuIndex, fetchStall, fetchStallMenu, fetchStallOrders, fetchTodayOrders,
  getSellerSession, loadSellerProfile, onSellerAuthChange, sellerUpdateOrder, setMenuAvailability,
  signInSeller, signOutSeller, subscribeSellerProfile, subscribeStallData, subscribeStallOrders,
} from './backend.js';
import { demoMenu, demoMenuIndex, demoOrders, demoProfile, demoStall } from './demo.js';
import { displayOrderTotal } from './order-utils.js';
import './style.css';

const rupiah = (value) => `Rp${Number(value || 0).toLocaleString('id-ID')}`;
const compactRupiah = (value) => {
  const amount = Number(value || 0);
  if (amount >= 1000000) return `Rp${(amount / 1000000).toLocaleString('id-ID', { maximumFractionDigits: 1 })}jt`;
  if (amount >= 1000) return `Rp${Math.round(amount / 1000)}rb`;
  return `Rp${amount}`;
};

const timeFormatter = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' });
const dateFormatter = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const longDateFormatter = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

const isToday = (value) => {
  const date = new Date(value);
  const now = new Date();
  return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate();
};
const orderTime = (value) => (isToday(value) ? timeFormatter.format(new Date(value)) : dateFormatter.format(new Date(value)));
const byOldest = (a, b) => new Date(a.createdAt) - new Date(b.createdAt);

const STATUS_META = {
  MENUNGGU_PERSETUJUAN: { label: 'Menunggu', tone: 'yellow' },
  DITERIMA: { label: 'Diterima', tone: 'orange' },
  DIPROSES: { label: 'Diproses', tone: 'blue' },
  SIAP: { label: 'Siap', tone: 'green' },
  SELESAI: { label: 'Selesai', tone: 'green' },
  DIBATALKAN: { label: 'Dibatalkan', tone: 'muted' },
};

const PAYMENT_META = {
  QRIS: { label: 'QRIS', icon: QrCode },
  TRANSFER_VA: { label: 'Transfer VA', icon: CreditCard },
  TUNAI: { label: 'Tunai', icon: Banknote },
};

const PAYMENT_STATUS_META = {
  LUNAS: { label: 'Lunas', tone: 'paid' },
  BELUM_LUNAS: { label: 'Belum lunas', tone: 'unpaid' },
  DIKEMBALIKAN: { label: 'Dikembalikan', tone: 'refunded' },
};

const ACTIONS = {
  terima: { label: 'Terima', icon: Check, variant: 'primary' },
  tolak: { label: 'Tolak', icon: X, variant: 'danger-ghost' },
  proses: { label: 'Proses', icon: CookingPot, variant: 'primary' },
  siap: { label: 'Siap diambil', icon: PackageCheck, variant: 'primary' },
  selesai: { label: 'Selesai', icon: CheckCircle2, variant: 'primary' },
  batal: { label: 'Batalkan', icon: XCircle, variant: 'danger-ghost' },
};

const ACTION_SUCCESS = {
  terima: 'Pesanan diterima.',
  tolak: 'Pesanan ditolak.',
  proses: 'Pesanan mulai diproses.',
  siap: 'Pesanan siap diambil.',
  selesai: 'Pesanan selesai.',
  batal: 'Pesanan dibatalkan.',
  tunai_lunas: 'Pembayaran tunai ditandai lunas.',
};

const REASON_PRESETS = {
  tolak: ['Stok habis', 'Kantin tutup', 'Menu tidak tersedia', 'Antrian terlalu panjang'],
  batal: ['Diminta pembeli', 'Stok habis', 'Salah input pesanan', 'Kantin tutup'],
};

const TABS = [
  { id: 'masuk', label: 'Masuk', icon: BellRing },
  { id: 'aktif', label: 'Aktif', icon: CookingPot },
  { id: 'riwayat', label: 'Riwayat', icon: History },
  { id: 'menu', label: 'Menu', icon: Utensils },
  { id: 'laporan', label: 'Laporan', icon: BarChart3 },
];

const orderActions = (order) => {
  let actions;
  switch (order.status) {
    case 'MENUNGGU_PERSETUJUAN': actions = ['tolak', 'terima']; break;
    case 'DITERIMA': actions = ['batal', 'proses']; break;
    case 'DIPROSES': actions = ['batal', 'siap']; break;
    case 'SIAP': actions = ['batal', 'selesai']; break;
    default: actions = [];
  }
  // RPC menolak pembatalan/penolakan pesanan yang sudah lunas: refund dulu.
  return order.paymentStatus === 'LUNAS' ? actions.filter((action) => action !== 'batal' && action !== 'tolak') : actions;
};

const canMarkCash = (order) => order.paymentMethod === 'TUNAI'
  && order.paymentStatus !== 'LUNAS'
  && !['SELESAI', 'DIBATALKAN'].includes(order.status);

// Perubahan optimistis setelah RPC sukses; data server menyusul lewat realtime.
const applyLocalAction = (order, action, reason) => {
  const next = { ...order, history: [...order.history, { action, at: new Date().toISOString() }] };
  if (action === 'terima') next.status = 'DITERIMA';
  if (action === 'proses') next.status = 'DIPROSES';
  if (action === 'siap') next.status = 'SIAP';
  if (action === 'selesai') next.status = 'SELESAI';
  if (action === 'tolak' || action === 'batal') {
    next.status = 'DIBATALKAN';
    next.cancellationReason = reason || '';
  }
  if (action === 'tunai_lunas') next.paymentStatus = 'LUNAS';
  return next;
};

const friendlyError = (error) => {
  const message = String(error?.message || error || '').trim();
  const known = {
    'Invalid login credentials': 'Email atau kata sandi salah.',
    'Email not confirmed': 'Email belum dikonfirmasi. Cek kotak masuk emailmu.',
    'Failed to fetch': 'Tidak bisa menghubungi server. Periksa koneksi internet.',
  };
  if (known[message]) return known[message];
  const rpc = {
    ALASAN_WAJIB: 'Alasan wajib diisi untuk menolak atau membatalkan pesanan.',
    TRANSISI_TIDAK_VALID: 'Status pesanan sudah berubah. Muat ulang lalu coba lagi.',
    KANTIN_TIDAK_COCOK: 'Pesanan ini bukan milik kantinmu.',
    BUKAN_PENJUAL: 'Akun ini tidak terdaftar sebagai penjual kantin.',
    PESANAN_TIDAK_ADA: 'Pesanan tidak ditemukan. Mungkin sudah dihapus.',
    AKSI_TIDAK_VALID: 'Aksi pesanan tidak dikenal.',
    PESANAN_SUDAH_DIBAYAR: 'Pesanan sudah dibayar lunas. Proses refund dulu sebelum membatalkan.',
    BUKAN_PEMBAYARAN_TUNAI: 'Konfirmasi tunai hanya untuk pesanan dengan metode tunai.',
    TIDAK_TERAUTENTIKASI: 'Sesi berakhir. Silakan masuk lagi.',
  };
  if (rpc[message]) return rpc[message];
  if (/profiles/i.test(message) && /does not exist|schema cache/i.test(message)) {
    return 'Tabel profil belum tersedia di server. Hubungi operator SUKAntin.';
  }
  if (/seller_update_order/i.test(message) && /does not exist|schema cache/i.test(message)) {
    return 'Fungsi pembaruan pesanan belum tersedia di server. Hubungi operator.';
  }
  if (/permission denied|row-level security|violates row-level/i.test(message)) {
    return 'Akses ditolak. Pastikan akun ini terdaftar sebagai penjual kantin.';
  }
  if (/JWT|token|session|sesi/i.test(message) || error?.code === 'PGRST301') {
    return 'Sesi berakhir. Silakan masuk lagi.';
  }
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(message)) {
    return 'Tidak bisa menghubungi server. Periksa koneksi internet.';
  }
  // Detail teknis (nama tabel/kolom/kendala SQL) tidak ditampilkan ke pengguna.
  if (import.meta.env.DEV) console.error(error);
  return 'Terjadi kesalahan. Coba lagi.';
};

function StatusBar() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <div className="status-bar" aria-hidden="true">
      <span>{timeFormatter.format(now)}</span>
      <span className="status-icons"><Signal size={14} strokeWidth={2.4} /><Wifi size={15} strokeWidth={2.4} /><BatteryFull size={17} strokeWidth={2.2} /></span>
    </div>
  );
}

function BrandLockup() {
  return (
    <div className="brand-lockup">
      <span className="brand-mark"><Utensils size={18} /></span>
      <span className="brand-text"><b>SUKAntin<span> Penjual</span></b><small>Dashboard kantin kampus</small></span>
    </div>
  );
}

function Toast({ toast }) {
  if (!toast) return null;
  const isError = toast.tone === 'error';
  return (
    <div
      className={`toast seller-toast ${isError ? 'is-error' : ''}`}
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      aria-atomic="true"
    >
      {isError ? <TriangleAlert size={16} /> : <CheckCircle2 size={16} />}
      <span>{toast.message}</span>
    </div>
  );
}

function Splash() {
  return (
    <div className="app-background">
      <div className="app-shell">
        <div className="seller-splash" role="status" aria-live="polite">
          <span className="brand-mark"><Utensils size={22} /></span>
          <LoaderCircle className="spin" size={22} />
          <p>Memeriksa sesi penjual…</p>
        </div>
      </div>
    </div>
  );
}

function LoginScreen({ onLogin, notice }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const busyRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => () => { mountedRef.current = false; }, []);

  const submit = async (event) => {
    event.preventDefault();
    if (busyRef.current) return;
    busyRef.current = true;
    setError('');
    setBusy(true);
    try {
      await onLogin(email, password);
    } catch (loginError) {
      if (mountedRef.current) setError(friendlyError(loginError));
    } finally {
      busyRef.current = false;
      // Login sukses akan melepas layar ini; jangan setState setelah unmount.
      if (mountedRef.current) setBusy(false);
    }
  };

  const shownError = error || notice;

  return (
    <div className="app-background">
      <div className="app-shell">
        <StatusBar />
        <div className="page-scroll seller-login-scroll">
          <div className="seller-login-top"><BrandLockup /></div>

          <section className="seller-login-hero">
            <span className="seller-hero-icon"><Store size={27} /></span>
            <span className="eyebrow">KHUSUS PENJUAL</span>
            <h1>Kelola pesanan kantinmu.</h1>
            <p>Masuk untuk menerima, memproses, dan menyelesaikan pesanan secara realtime.</p>
          </section>

          <form className="seller-login-form" onSubmit={submit}>
            {shownError && (
              <div className="seller-notice is-error" role="alert">
                <TriangleAlert size={15} />
                <span>{shownError}</span>
              </div>
            )}

            <div className="seller-field">
              <label htmlFor="seller-email">Email penjual</label>
              <div className="seller-input">
                <Mail size={16} aria-hidden="true" />
                <input
                  id="seller-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="nama@kantin.ac.id"
                  autoComplete="email"
                  inputMode="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                />
              </div>
            </div>

            <div className="seller-field">
              <label htmlFor="seller-password">Kata sandi</label>
              <div className="seller-input">
                <Lock size={16} aria-hidden="true" />
                <input
                  id="seller-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Kata sandi akun penjual"
                  autoComplete="current-password"
                  required
                />
                <button
                  className="seller-input-toggle"
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  aria-pressed={showPassword}
                  aria-controls="seller-password"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button className="button button-primary button-full seller-submit" type="submit" disabled={busy || DEMO_MODE}>
              {busy ? <LoaderCircle className="spin" size={17} /> : <LogIn size={17} />}
              {busy ? 'Memeriksa akun…' : 'Masuk sebagai penjual'}
            </button>
            {DEMO_MODE && <p className="seller-login-foot"><ShieldCheck size={13} /> Mode demo: login penjual hanya tersedia di aplikasi aslinya.</p>}
          </form>

          <p className="seller-login-foot"><ShieldCheck size={13} /> Hanya akun dengan peran penjual yang bisa masuk di sini.</p>
        </div>
      </div>
    </div>
  );
}

function BlockedScreen({ message, detail, onLogout, onRetry, busy }) {
  return (
    <div className="app-background">
      <div className="app-shell">
        <StatusBar />
        <div className="page-scroll seller-blocked-scroll">
          <div className="seller-blocked">
            <span className="seller-blocked-icon"><TriangleAlert size={26} /></span>
            <span className="eyebrow">AKSES PENJUAL DITOLAK</span>
            <h1>{message}</h1>
            <p>{detail}</p>
            {onRetry && (
              <button className="button button-primary button-full" type="button" onClick={onRetry} disabled={busy}>
                {busy ? <LoaderCircle className="spin" size={16} /> : <RefreshCw size={16} />} Coba lagi
              </button>
            )}
            <button className="button button-secondary button-full" type="button" onClick={onLogout} disabled={busy}>
              {busy ? <LoaderCircle className="spin" size={16} /> : <LogOut size={16} />} Keluar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const OrderCard = memo(function OrderCard({ order, menuIndex, isNew, busy, onRequest, onAction }) {
  const status = STATUS_META[order.status] || { label: order.status || 'Status tidak dikenal', tone: 'muted' };
  const payment = PAYMENT_META[order.paymentMethod] || { label: order.paymentMethod || 'Pembayaran', icon: Wallet };
  const paymentStatus = PAYMENT_STATUS_META[order.paymentStatus] || { label: order.paymentStatus || 'Belum lunas', tone: 'unpaid' };
  const PaymentIcon = payment.icon;

  const lines = order.lines.map((line) => {
    const item = menuIndex[line.menuId];
    return {
      ...line,
      name: line.name || item?.name || 'Menu',
      price: line.price || Number(item?.price || 0),
      emoji: line.emoji || item?.emoji || '🍽️',
    };
  });
  const total = displayOrderTotal(order, lines);
  const itemCount = lines.reduce((sum, line) => sum + line.qty, 0);
  const actions = orderActions(order);

  return (
    <article className={`seller-order-card ${isNew ? 'is-new' : ''}`}>
      <header className="seller-order-head">
        <div className="seller-order-code">
          <span className="eyebrow">KODE PESANAN</span>
          <b>{order.code}</b>
        </div>
        <div className="seller-order-flags">
          {isNew && <span className="seller-new-tag">Baru</span>}
          <span className={`status-badge tone-${status.tone}`}>{status.label}</span>
        </div>
      </header>

      <div className="seller-order-meta">
        <span><Clock3 size={12} /> {orderTime(order.createdAt)}</span>
        <span><MapPin size={12} /> {order.table ? `Meja ${order.table}` : 'Tanpa meja'}</span>
        <span className={`pay-chip is-${paymentStatus.tone}`}><PaymentIcon size={12} /> {payment.label} · {paymentStatus.label}</span>
      </div>

      {lines.length > 0 ? (
        <ul className="seller-lines">
          {lines.map((line) => (
            <li key={line.key}>
              <span className="seller-line-emoji" aria-hidden="true">{line.emoji}</span>
              <div className="seller-line-copy">
                <b>{line.qty}× {line.name}</b>
                {line.note && <small>Catatan: {line.note}</small>}
              </div>
              <span className="seller-line-price">{rupiah(line.price * line.qty)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="seller-lines-empty">Rincian item tidak tersedia.</p>
      )}

      {order.note && <p className="seller-order-note"><ReceiptText size={13} /> Catatan pesanan: {order.note}</p>}

      <div className="seller-order-total">
        <span>{itemCount ? `${itemCount} item · Total` : 'Total'}</span>
        <strong>{rupiah(total)}</strong>
      </div>

      {order.status === 'DIBATALKAN' && order.cancellationReason && (
        <p className="seller-cancel-note"><XCircle size={13} /> Alasan: {order.cancellationReason}</p>
      )}

      {(actions.length > 0 || canMarkCash(order)) && (
        <div className="seller-order-actions">
          {busy && <span className="seller-busy-note"><LoaderCircle className="spin" size={13} /> Memperbarui…</span>}
          {canMarkCash(order) && (
            <button className="button button-cash" type="button" onClick={() => onRequest('confirm', 'tunai_lunas', order)} disabled={busy}>
              <Banknote size={15} /> Tandai tunai lunas
            </button>
          )}
          {actions.map((actionId) => {
            const action = ACTIONS[actionId];
            const Icon = action.icon;
            const needsReason = actionId === 'tolak' || actionId === 'batal';
            return (
              <button
                key={actionId}
                className={`button button-${action.variant}`}
                type="button"
                disabled={busy}
                onClick={() => (needsReason ? onRequest('reason', actionId, order) : onAction(order, actionId))}
              >
                <Icon size={15} /> {action.label}
              </button>
            );
          })}
        </div>
      )}
    </article>
  );
});

function ActionSheet({ sheet, busy, onClose, onSubmit }) {
  const [reason, setReason] = useState('');
  const dialogRef = useRef(null);
  const isReason = sheet.kind === 'reason';
  const danger = sheet.action === 'tolak' || sheet.action === 'batal';
  const presets = REASON_PRESETS[sheet.action] || [];
  const hintId = `seller-reason-hint-${sheet.order.id}`;

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const node = dialogRef.current;
    const target = node?.querySelector(isReason ? 'textarea' : '.modal-action-stack .button');
    target?.focus();
    return () => {
      if (previouslyFocused instanceof HTMLElement && document.contains(previouslyFocused)) {
        previouslyFocused.focus();
      }
    };
  }, [isReason]);

  const trapFocus = (event) => {
    if (event.key !== 'Tab') return;
    const node = dialogRef.current;
    if (!node) return;
    const focusable = [...node.querySelectorAll('button:not(:disabled), textarea:not(:disabled), input:not(:disabled), select:not(:disabled), a[href]')]
      .filter((element) => element.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const title = sheet.action === 'tolak' ? 'Tolak pesanan ini?'
    : sheet.action === 'batal' ? 'Batalkan pesanan?'
      : 'Konfirmasi pembayaran tunai';
  const description = sheet.action === 'tunai_lunas'
    ? `Pastikan ${rupiah(sheet.order.total)} sudah diterima dari pembeli untuk pesanan ${sheet.order.code}.`
    : `Pesanan ${sheet.order.code} akan ditandai ${sheet.action === 'tolak' ? 'ditolak' : 'dibatalkan'}. Pembeli melihat alasannya.`;
  const confirmLabel = sheet.action === 'tolak' ? 'Tolak pesanan'
    : sheet.action === 'batal' ? 'Batalkan pesanan'
      : 'Ya, sudah lunas';

  return (
    <div
      className="sheet-scrim"
      role="presentation"
      onClick={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}
    >
      <div
        ref={dialogRef}
        className="bottom-sheet seller-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="seller-sheet-title"
        aria-describedby="seller-sheet-desc"
        aria-busy={busy}
        onKeyDown={trapFocus}
      >
        <span className="sheet-handle" />
        <button className="sheet-close" type="button" onClick={onClose} aria-label="Tutup" disabled={busy}><X size={16} /></button>
        <div className={`modal-icon-wrap ${danger ? 'warning' : 'peach'}`}>
          {sheet.action === 'tunai_lunas' ? <Banknote size={24} /> : danger ? <TriangleAlert size={24} /> : <CheckCircle2 size={24} />}
        </div>
        <span className="eyebrow">{sheet.order.code}</span>
        <h2 id="seller-sheet-title">{title}</h2>
        <p id="seller-sheet-desc">{description}</p>

        {isReason && (
          <>
            <div className="note-chips seller-reason-chips">
              {presets.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={reason === preset ? 'selected' : ''}
                  aria-pressed={reason === preset}
                  onClick={() => setReason(preset)}
                  disabled={busy}
                >
                  {preset}
                </button>
              ))}
            </div>
            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Tulis alasan untuk pembeli…"
              rows={3}
              maxLength={240}
              disabled={busy}
              aria-label={sheet.action === 'tolak' ? 'Alasan penolakan' : 'Alasan pembatalan'}
              aria-describedby={hintId}
            />
            <small className="seller-reason-hint" id={hintId}>
              {reason.trim() ? `${reason.trim().length}/240 karakter` : 'Alasan wajib diisi.'}
            </small>
          </>
        )}

        <div className="modal-action-stack">
          <button
            className={`button ${danger ? 'button-danger' : 'button-primary'}`}
            type="button"
            disabled={busy || (isReason && !reason.trim())}
            onClick={() => onSubmit(reason.trim())}
          >
            {busy ? <LoaderCircle className="spin" size={16} /> : sheet.action === 'tunai_lunas' ? <Banknote size={16} /> : danger ? <X size={16} /> : <Check size={16} />}
            {confirmLabel}
          </button>
          <button className="text-button" type="button" onClick={onClose} disabled={busy}>Kembali</button>
        </div>
      </div>
    </div>
  );
}

function EmptyState({ icon: Icon, title, text }) {
  return (
    <div className="empty-state seller-empty">
      <span className="empty-icon"><Icon size={25} /></span>
      <h2>{title}</h2>
      <p>{text}</p>
    </div>
  );
}

function Dashboard({ profile, onLogout, loggingOut, demo = false }) {
  const stallId = profile.stallId;
  const [orders, setOrders] = useState(() => (demo ? demoOrders : []));
  const [todayOrders, setTodayOrders] = useState(() => (demo ? demoOrders : []));
  const [menuIndex, setMenuIndex] = useState(() => (demo ? demoMenuIndex : {}));
  const [stall, setStall] = useState(() => (demo ? demoStall : null));
  const [loading, setLoading] = useState(!demo);
  const [loadError, setLoadError] = useState('');
  const [tab, setTab] = useState('masuk');
  const [connection, setConnection] = useState(demo ? 'demo' : 'connecting');
  const [reconnectKey, setReconnectKey] = useState(0);
  const [newIds, setNewIds] = useState(() => (demo ? new Set(['demo-1']) : new Set()));
  const [busyIds, setBusyIds] = useState(() => new Set());
  const [sheet, setSheet] = useState(null);
  const [toast, setToast] = useState(null);
  const [menuList, setMenuList] = useState(() => (demo ? demoMenu : []));
  const [menuBusyIds, setMenuBusyIds] = useState(() => new Set());

  const toastTimer = useRef(null);
  const refreshTimer = useRef(null);
  const aliveRef = useRef(true);
  const requestRef = useRef(0);
  const pendingRef = useRef(new Set());

  const showToast = useCallback((message, tone = 'success') => {
    window.clearTimeout(toastTimer.current);
    setToast({ message, tone });
    toastTimer.current = window.setTimeout(() => setToast(null), 3400);
  }, []);

  useEffect(() => () => {
    aliveRef.current = false;
    window.clearTimeout(toastTimer.current);
    window.clearTimeout(refreshTimer.current);
  }, []);

  const loadOrders = useCallback(async ({ silent = false } = {}) => {
    if (demo) return;
    const requestId = ++requestRef.current;
    if (!silent) setLoading(true);
    try {
      const [rows, todayRows] = await Promise.all([
        fetchStallOrders(stallId),
        fetchTodayOrders(stallId),
      ]);
      if (!aliveRef.current || requestId !== requestRef.current) return;
      setOrders(rows);
      setTodayOrders(todayRows);
      // Buang penanda "Baru" untuk pesanan yang sudah tidak menunggu.
      setNewIds((previous) => {
        if (!previous.size) return previous;
        const waiting = new Set(rows.filter((order) => order.status === 'MENUNGGU_PERSETUJUAN').map((order) => order.id));
        const next = new Set([...previous].filter((id) => waiting.has(id)));
        return next.size === previous.size ? previous : next;
      });
      setLoadError('');
    } catch (error) {
      if (!aliveRef.current || requestId !== requestRef.current) return;
      setLoadError(friendlyError(error));
    } finally {
      if (aliveRef.current && requestId === requestRef.current) setLoading(false);
    }
  }, [demo, stallId]);

  const scheduleRefresh = useCallback(() => {
    window.clearTimeout(refreshTimer.current);
    refreshTimer.current = window.setTimeout(() => { loadOrders({ silent: true }); }, 350);
  }, [loadOrders]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch async; loading diset di awal permintaan
  useEffect(() => { if (!demo) loadOrders(); }, [demo, loadOrders]);

  const loadMenu = useCallback(async () => {
    if (demo) return;
    const [indexResult, listResult, stallResult] = await Promise.allSettled([
      fetchMenuIndex(stallId),
      fetchStallMenu(stallId),
      fetchStall(stallId),
    ]);
    if (!aliveRef.current) return;
    if (indexResult.status === 'fulfilled') setMenuIndex(indexResult.value || {});
    if (listResult.status === 'fulfilled') setMenuList(listResult.value || []);
    if (stallResult.status === 'fulfilled') setStall(stallResult.value);
  }, [demo, stallId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- muat data eksternal saat mount
    loadMenu();
  }, [loadMenu]);

  // Perubahan katalog dari admin/perangkat lain langsung dimuat ulang.
  useEffect(() => {
    if (demo) return undefined;
    let timer = null;
    const schedule = () => {
      if (!aliveRef.current) return;
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => { timer = null; loadMenu(); }, 300);
    };
    let unsubscribe = () => {};
    try { unsubscribe = subscribeStallData(stallId, schedule); } catch { /* Refresh saat fokus tetap ada. */ }
    window.addEventListener('focus', schedule);
    return () => {
      if (timer) window.clearTimeout(timer);
      unsubscribe();
      window.removeEventListener('focus', schedule);
    };
  }, [demo, stallId, loadMenu]);

  useEffect(() => {
    if (demo) return undefined;
    let alive = true;
    let unsubscribe = () => {};
    // eslint-disable-next-line react-hooks/set-state-in-effect -- status koneksi eksternal sebelum subscribe
    setConnection('connecting');
    try {
      unsubscribe = subscribeStallOrders(stallId, (payload) => {
        if (!alive) return;
        if (payload?.eventType === 'INSERT' && payload.new?.id) {
          setNewIds((previous) => new Set(previous).add(payload.new.id));
        }
        scheduleRefresh();
      }, (status) => {
        if (!alive) return;
        if (status === 'SUBSCRIBED') {
          setConnection('live');
          scheduleRefresh();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          setConnection('offline');
        } else {
          setConnection('connecting');
        }
      });
    } catch {
      if (alive) setConnection('offline');
    }
    return () => { alive = false; unsubscribe(); };
  }, [demo, stallId, reconnectKey, scheduleRefresh]);

  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === 'visible') scheduleRefresh(); };
    const onOnline = () => scheduleRefresh();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
    };
  }, [scheduleRefresh]);

  useEffect(() => {
    if (!sheet) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape' && !busyIds.has(sheet.order.id)) setSheet(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sheet, busyIds]);

  const grouped = useMemo(() => {
    const stage = { DITERIMA: 0, DIPROSES: 1, SIAP: 2 };
    return {
      masuk: orders.filter((order) => order.status === 'MENUNGGU_PERSETUJUAN').sort(byOldest),
      aktif: orders.filter((order) => ['DITERIMA', 'DIPROSES', 'SIAP'].includes(order.status))
        .sort((a, b) => (stage[a.status] - stage[b.status]) || byOldest(a, b)),
      riwayat: orders.filter((order) => ['SELESAI', 'DIBATALKAN'].includes(order.status)),
    };
  }, [orders]);

  const report = useMemo(() => {
    const valid = todayOrders.filter((order) => order.status !== 'DIBATALKAN');
    const sum = (list) => list.reduce((total, order) => total + order.total, 0);
    const paid = valid.filter((order) => order.paymentStatus === 'LUNAS');
    const cash = valid.filter((order) => order.paymentMethod === 'TUNAI');
    const cashPaid = cash.filter((order) => order.paymentStatus === 'LUNAS');
    const salesTotal = sum(valid);
    const paidTotal = sum(paid);
    return {
      count: todayOrders.length,
      validCount: valid.length,
      cancelled: todayOrders.length - valid.length,
      salesTotal,
      paidTotal,
      unpaidTotal: salesTotal - paidTotal,
      cashTotal: sum(cash),
      cashPaid: sum(cashPaid),
      cashPending: sum(cash) - sum(cashPaid),
      qris: sum(valid.filter((order) => order.paymentMethod === 'QRIS')),
      transfer: sum(valid.filter((order) => order.paymentMethod === 'TRANSFER_VA')),
      pending: valid.filter((order) => order.status === 'MENUNGGU_PERSETUJUAN').length,
      active: valid.filter((order) => ['DITERIMA', 'DIPROSES', 'SIAP'].includes(order.status)).length,
      done: valid.filter((order) => order.status === 'SELESAI').length,
    };
  }, [todayOrders]);

  const unpaidNote = report.validCount === 0
    ? 'Belum ada pesanan hari ini'
    : report.unpaidTotal > 0
      ? `${rupiah(report.unpaidTotal)} belum lunas`
      : 'Semua pesanan lunas';

  const runAction = useCallback(async (order, action, reason = null) => {
    if (demo) {
      setSheet(null);
      showToast('Mode demo: aksi tidak dikirim ke server.');
      return;
    }
    if (!order?.id || pendingRef.current.has(order.id)) return;
    pendingRef.current.add(order.id);
    setBusyIds(new Set(pendingRef.current));
    try {
      await sellerUpdateOrder(order.id, action, reason);
      if (!aliveRef.current) return;
      // Batalkan respons fetch lama agar status optimistis tidak tertimpa data usang.
      requestRef.current += 1;
      setOrders((previous) => previous.map((row) => (row.id === order.id ? applyLocalAction(row, action, reason) : row)));
      setNewIds((previous) => {
        if (!previous.has(order.id)) return previous;
        const next = new Set(previous);
        next.delete(order.id);
        return next;
      });
      // Jangan tutup sheet pesanan lain yang mungkin dibuka saat aksi berjalan.
      setSheet((current) => (current && current.order.id === order.id ? null : current));
      showToast(ACTION_SUCCESS[action] || 'Pesanan diperbarui.');
      scheduleRefresh();
    } catch (error) {
      if (aliveRef.current) {
        showToast(friendlyError(error), 'error');
        scheduleRefresh();
      }
    } finally {
      pendingRef.current.delete(order.id);
      if (aliveRef.current) setBusyIds(new Set(pendingRef.current));
    }
  }, [demo, scheduleRefresh, showToast]);

  const requestAction = useCallback((kind, action, order) => setSheet({ kind, action, order }), []);

  const submitSheet = (reason) => {
    if (!sheet) return;
    runAction(sheet.order, sheet.action, sheet.action === 'tunai_lunas' ? null : reason);
  };

  const toggleMenuAvailability = async (item) => {
    if (demo) {
      showToast('Mode demo: perubahan menu tidak dikirim ke server.');
      return;
    }
    if (menuBusyIds.has(item.id)) return;
    setMenuBusyIds((previous) => new Set(previous).add(item.id));
    try {
      await setMenuAvailability(item.id, !item.available);
      setMenuList((previous) => previous.map((row) => (row.id === item.id ? { ...row, available: !row.available } : row)));
      showToast(`${item.name} ${item.available ? 'ditandai habis' : 'tersedia lagi'}.`);
    } catch (error) {
      showToast(friendlyError(error), 'error');
    } finally {
      setMenuBusyIds((previous) => { const next = new Set(previous); next.delete(item.id); return next; });
    }
  };

  const counts = { masuk: grouped.masuk.length, aktif: grouped.aktif.length, riwayat: grouped.riwayat.length };
  const visible = tab === 'masuk' ? grouped.masuk : tab === 'aktif' ? grouped.aktif : tab === 'riwayat' ? grouped.riwayat : [];

  const tabCopy = {
    masuk: { title: 'Pesanan masuk', text: 'Menunggu persetujuanmu.', emptyTitle: 'Belum ada pesanan masuk', emptyText: 'Pesanan baru dari pembeli akan muncul di sini secara otomatis.' },
    aktif: { title: 'Sedang berjalan', text: 'Diterima, diproses, dan siap diambil.', emptyTitle: 'Tidak ada pesanan aktif', emptyText: 'Pesanan yang kamu terima akan tampil di sini.' },
    riwayat: { title: 'Riwayat pesanan', text: 'Pesanan selesai dan dibatalkan.', emptyTitle: 'Belum ada riwayat', emptyText: 'Pesanan yang selesai atau dibatalkan akan tercatat di sini.' },
  }[tab];

  return (
    <div className="app-background">
      <div className="app-shell seller-shell">
        <StatusBar />
        <header className="page-header seller-header">
          <BrandLockup />
          <div className="header-right">
            {demo ? <span className="seller-count-pill">Demo</span> : (
              <button className="header-icon" type="button" onClick={onLogout} aria-label="Keluar dari akun penjual" disabled={loggingOut}>
                {loggingOut ? <LoaderCircle className="spin" size={17} /> : <LogOut size={18} />}
              </button>
            )}
          </div>
        </header>

        <div className="page-scroll seller-scroll">
          <section className="seller-hero">
            <div className="seller-hero-copy">
              <span className="eyebrow">KANTIN</span>
              <h1>{stall?.name || `Kantin ${stallId}`}</h1>
              <p>{profile.displayName || profile.email || 'Akun penjual'}</p>
            </div>
            <div className={`seller-connection is-${connection}`}>
              <i aria-hidden="true" />
              <span role="status">{connection === 'live' ? 'Realtime aktif' : connection === 'connecting' ? 'Menyambung…' : connection === 'demo' ? 'Mode demo' : 'Terputus'}</span>
              {connection === 'offline' && (
                <button type="button" onClick={() => setReconnectKey((value) => value + 1)} aria-label="Sambungkan ulang realtime">
                  <RefreshCw size={12} />
                </button>
              )}
            </div>
          </section>

          {demo && <div className="seller-notice"><ShieldCheck size={15} /><span>Mode demo · data contoh, aksi tidak dikirim ke server.</span></div>}

          <div className="seller-today" aria-label="Ringkasan hari ini">
            <div><ReceiptText size={14} /><span>Pesanan</span><b>{report.count}</b></div>
            <div><Wallet size={14} /><span>Penjualan</span><b>{compactRupiah(report.salesTotal)}</b></div>
            <div><Banknote size={14} /><span>Tunai</span><b>{compactRupiah(report.cashPaid)}</b></div>
          </div>

          {loadError && (
            <div className="seller-notice is-error seller-load-error" role="alert">
              <TriangleAlert size={15} />
              <span>{loadError}</span>
              <button type="button" onClick={() => loadOrders()}>Coba lagi</button>
            </div>
          )}

          {tab === 'menu' ? (
            <section className="seller-list-section">
              <div className="seller-list-head">
                <div><h2>Menu kantin</h2><p>Tandai menu yang habis agar tidak bisa dipesan pembeli.</p></div>
                {menuList.length > 0 && <span className="seller-count-pill">{menuList.filter((item) => item.available).length}/{menuList.length} tersedia</span>}
              </div>
              {menuList.length === 0 ? (
                <EmptyState icon={Utensils} title="Belum ada menu" text="Menu kantin akan tampil di sini setelah dibuat." />
              ) : (
                <ul className="seller-menu-list">
                  {menuList.map((item) => (
                    <li key={item.id} className="seller-menu-row">
                      <span className="seller-line-emoji" aria-hidden="true">{item.emoji || '🍽️'}</span>
                      <div className="seller-line-copy"><b>{item.name}</b><small>{rupiah(item.price)} · {item.available ? 'Tersedia' : 'Habis'}</small></div>
                      <button className="button button-secondary seller-menu-toggle" type="button" disabled={menuBusyIds.has(item.id)} aria-pressed={!item.available} onClick={() => toggleMenuAvailability(item)}>
                        {menuBusyIds.has(item.id) ? <LoaderCircle className="spin" size={14} /> : item.available ? 'Tandai habis' : 'Tersedia lagi'}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : tab === 'laporan' ? (
            <section className="seller-report">
              <div className="section-heading">
                <div><h2>Laporan hari ini</h2><p>{longDateFormatter.format(new Date())}</p></div>
              </div>

              <div className="seller-report-grid">
                <article className="seller-stat">
                  <span>Pesanan</span>
                  <b>{report.count}</b>
                  <small>{report.validCount} aktif/selesai · {report.cancelled} batal</small>
                </article>
                <article className="seller-stat is-accent">
                  <span>Nilai pesanan</span>
                  <b>{rupiah(report.salesTotal)}</b>
                  <small>Tanpa pesanan dibatalkan</small>
                </article>
                <article className="seller-stat">
                  <span>Uang diterima</span>
                  <b>{rupiah(report.paidTotal)}</b>
                  <small>{unpaidNote}</small>
                </article>
              </div>

              <div className="seller-report-card">
                <h3>Metode pembayaran</h3>
                <div className="seller-report-row"><span><QrCode size={14} /> QRIS</span><b>{rupiah(report.qris)}</b></div>
                <div className="seller-report-row"><span><CreditCard size={14} /> Transfer VA</span><b>{rupiah(report.transfer)}</b></div>
                <div className="seller-report-row"><span><Banknote size={14} /> Tunai</span><b>{rupiah(report.cashTotal)}</b></div>
                <div className="seller-report-row is-muted"><span><Banknote size={14} /> Tunai lunas</span><b>{rupiah(report.cashPaid)}</b></div>
                <div className="seller-report-row is-muted"><span><Banknote size={14} /> Tunai belum lunas</span><b>{rupiah(report.cashPending)}</b></div>
              </div>

              <div className="seller-report-card">
                <h3>Status pesanan</h3>
                <div className="seller-report-row"><span><BellRing size={14} /> Menunggu</span><b>{report.pending}</b></div>
                <div className="seller-report-row"><span><CookingPot size={14} /> Aktif diproses</span><b>{report.active}</b></div>
                <div className="seller-report-row"><span><CheckCircle2 size={14} /> Selesai</span><b>{report.done}</b></div>
                <div className="seller-report-row is-muted"><span><XCircle size={14} /> Dibatalkan</span><b>{report.cancelled}</b></div>
              </div>

              <p className="seller-report-foot"><ShieldCheck size={13} /> Laporan dihitung dari seluruh pesanan kantinmu hari ini.</p>
            </section>
          ) : (
            <section className="seller-list-section">
              <div className="seller-list-head">
                <div><h2>{tabCopy.title}</h2><p>{tabCopy.text}</p></div>
                {counts[tab] > 0 && <span className="seller-count-pill">{counts[tab]}</span>}
              </div>

              {loading ? (
                <div className="seller-loading" role="status" aria-live="polite"><LoaderCircle className="spin" size={20} /><span>Memuat pesanan…</span></div>
              ) : visible.length === 0 ? (
                loadError ? null : <EmptyState icon={Inbox} title={tabCopy.emptyTitle} text={tabCopy.emptyText} />
              ) : (
                <div className="seller-order-list">
                  {visible.map((order) => (
                    <OrderCard
                      key={order.id}
                      order={order}
                      menuIndex={menuIndex}
                      isNew={newIds.has(order.id)}
                      busy={busyIds.has(order.id)}
                      onRequest={requestAction}
                      onAction={runAction}
                    />
                  ))}
                </div>
              )}
            </section>
          )}
        </div>

        <nav className="bottom-nav seller-nav" aria-label="Navigasi penjual">
          {TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={active ? 'active' : ''}
                onClick={() => {
                  setTab(item.id);
                  if (item.id !== 'masuk') setNewIds(new Set());
                }}
                aria-current={active ? 'page' : undefined}
              >
                <span className="nav-icon-wrap">
                  <Icon size={20} strokeWidth={active ? 2.4 : 2} />
                  {item.id === 'masuk' && counts.masuk > 0 && <i className="nav-count" key={counts.masuk}>{counts.masuk > 99 ? '99+' : counts.masuk}</i>}
                </span>
                {item.label}
              </button>
            );
          })}
        </nav>

        <Toast toast={toast} />
        {sheet && (
          <ActionSheet
            key={`${sheet.order.id}-${sheet.action}`}
            sheet={sheet}
            busy={busyIds.has(sheet.order.id)}
            onClose={() => setSheet(null)}
            onSubmit={submitSheet}
          />
        )}
      </div>
    </div>
  );
}

export function App() {
  const [auth, setAuth] = useState({ loading: true, session: null, profile: null, error: '' });
  const [loggingOut, setLoggingOut] = useState(false);
  const [profileBusy, setProfileBusy] = useState(false);

  useEffect(() => {
    if (DEMO_MODE) return undefined;
    let alive = true;

    getSellerSession()
      .then(async (session) => {
        if (!alive) return;
        if (!session) {
          setAuth({ loading: false, session: null, profile: null, error: '' });
          return;
        }
        let profile = null;
        let error = '';
        try {
          profile = await loadSellerProfile();
        } catch (profileError) {
          error = friendlyError(profileError);
        }
        if (alive) setAuth({ loading: false, session, profile, error });
      })
      .catch(() => {
        if (alive) setAuth({ loading: false, session: null, profile: null, error: '' });
      });

    // Sesi bisa berakhir atau diperbarui di luar alur login (token kedaluwarsa,
    // logout dari tab/aplikasi lain). Dashboard ikut dilepas saat sesi hilang.
    const unsubscribe = onSellerAuthChange((event, session) => {
      if (!alive) return;
      if (event === 'SIGNED_OUT' || !session) {
        setAuth({ loading: false, session: null, profile: null, error: event === 'SIGNED_OUT' ? 'Sesi berakhir. Silakan masuk lagi.' : '' });
      } else if (event === 'SIGNED_IN') {
        setAuth((previous) => ({ ...previous, session }));
        // Sesi bisa diganti dari tab/aplikasi lain; muat ulang profilnya.
        loadSellerProfile()
          .then((profile) => { if (alive) setAuth((previous) => ({ ...previous, session, profile, error: profile ? '' : previous.error })); })
          .catch((profileError) => { if (alive) setAuth((previous) => ({ ...previous, session, error: friendlyError(profileError) })); });
      } else if (event === 'TOKEN_REFRESHED') {
        setAuth((previous) => (previous.session ? { ...previous, session } : previous));
      }
    });

    return () => { alive = false; unsubscribe(); };
  }, []);

  // Admin bisa memindahkan akun ke kantin lain saat penjual sedang masuk.
  useEffect(() => {
    if (DEMO_MODE || !auth.session?.user?.id) return undefined;
    const unsubscribe = subscribeSellerProfile(auth.session.user.id, () => {
      loadSellerProfile()
        .then((profile) => setAuth((previous) => ({ ...previous, profile, error: profile ? '' : previous.error })))
        .catch(() => { /* Tetap pakai profil lama sampai dimuat ulang. */ });
    });
    return unsubscribe;
  }, [auth.session]);

  const handleLogin = async (email, password) => {
    const session = await signInSeller(email, password);
    let profile = null;
    let error = '';
    try {
      profile = await loadSellerProfile();
    } catch (profileError) {
      error = friendlyError(profileError);
    }
    setAuth({ loading: false, session, profile, error });
  };

  const retryProfile = async () => {
    if (profileBusy) return;
    setProfileBusy(true);
    try {
      const profile = await loadSellerProfile();
      setAuth((previous) => ({ ...previous, profile, error: '' }));
    } catch (profileError) {
      setAuth((previous) => ({ ...previous, error: friendlyError(profileError) }));
    } finally {
      setProfileBusy(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await signOutSeller();
    } catch {
      /* Sesi lokal tetap dibersihkan walau server tidak bisa dihubungi. */
    } finally {
      setLoggingOut(false);
      setAuth({ loading: false, session: null, profile: null, error: '' });
    }
  };

  // Demo GitHub Pages: tampilkan dashboard dengan data contoh, tanpa login.
  if (DEMO_MODE) {
    return <Dashboard demo profile={demoProfile} onLogout={() => {}} loggingOut={false} />;
  }

  if (auth.loading) return <Splash />;

  if (!auth.session) return <LoginScreen onLogin={handleLogin} notice={auth.error} />;

  const profile = auth.profile;
  if (!profile) {
    const failed = Boolean(auth.error);
    return (
      <BlockedScreen
        message={failed ? 'Gagal memuat profil penjual' : 'Profil penjual tidak ditemukan'}
        detail={auth.error || 'Akun ini belum punya profil di SUKAntin. Hubungi operator kantin untuk mendaftarkan akun penjual.'}
        onLogout={handleLogout}
        onRetry={failed ? retryProfile : null}
        busy={loggingOut || profileBusy}
      />
    );
  }

  if (profile.role !== 'penjual') {
    return (
      <BlockedScreen
        message="Akun ini bukan akun penjual"
        detail="Aplikasi ini khusus untuk penjual kantin. Masuk dengan akun penjual yang sudah terdaftar, atau hubungi operator bila peran akunmu perlu diubah."
        onLogout={handleLogout}
        busy={loggingOut}
      />
    );
  }

  if (!profile.stallId) {
    return (
      <BlockedScreen
        message="Akun belum terhubung ke kantin"
        detail="Profil penjualmu belum punya stall_id. Hubungi operator SUKAntin agar akun ini dihubungkan ke kantin."
        onLogout={handleLogout}
        busy={loggingOut}
      />
    );
  }

  return <Dashboard profile={profile} onLogout={handleLogout} loggingOut={loggingOut} />;
}

// Service worker hanya di luar Tauri dan hanya untuk build produksi.
if ('serviceWorker' in navigator && import.meta.env.PROD && !window.__TAURI_INTERNALS__) {
  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
}

const rootElement = document.getElementById('root');
if (rootElement) createRoot(rootElement).render(<App />);
