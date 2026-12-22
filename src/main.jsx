import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ArrowLeft, ArrowRight, Banknote, BatteryFull, BellRing, Check, CheckCircle2,
  ChevronRight, Clock3, Compass, Copy, CreditCard, Download,
  Heart, House, Info, MapPin, Minus, PackageCheck, Plus, QrCode, ReceiptText,
  ScanLine, Search, Share2, ShieldCheck, ShoppingBag, Signal, SlidersHorizontal,
  Sparkles, Star, Store, Trash2, TriangleAlert, UserRound, Utensils, Wifi, WifiOff,
  X, CircleHelp, Camera, CookingPot, ThumbsUp, LogOut,
} from 'lucide-react';
import { applyCatalog, assetUrl, getItem, getStall, menuItems, money, orderStatusMeta, paymentMethods, safeParse, safeStore, stalls } from './data.js';
import { buildStatusShareUrl, canResumePayment, paymentStatusLabel, resolveShareBaseUrl, statusActionLabel } from './order-utils.js';
import { DEMO_MODE, clearReceipts, createOrders, ensureSession, fetchOrders, fetchPayment, getOrderStatus, getReceipt, loadCatalog, resetSession, saveRating as saveRatingRemote, startMidtransPayment, subscribeCatalog, subscribeOrders } from './backend.js';
import './style.css';

const STORAGE = {
  cart: 'sukantin.v2.cart',
  orders: 'sukantin.v2.orders',
  favorites: 'sukantin.v2.favorites',
  ratings: 'sukantin.v2.ratings',
  profile: 'sukantin.v2.profile',
  notifications: 'sukantin.v2.notifications',
  table: 'sukantin.v2.table',
};

const MAX_LINE_QTY = 20;
const PENDING_ORDER_TTL = 10 * 60 * 1000;
const CHECKOUT_KEY_STORAGE = 'sukantin.v2.checkoutKey';

// Kunci idempotensi disimpan per tab supaya retry setelah reload tetap memakai kunci yang sama.
const readStoredCheckoutKey = () => {
  try {
    const value = JSON.parse(window.sessionStorage.getItem(CHECKOUT_KEY_STORAGE) || 'null');
    return value && typeof value.signature === 'string' && typeof value.key === 'string' ? value : null;
  } catch {
    return null;
  }
};
const storeCheckoutKey = (value) => {
  try {
    if (value) window.sessionStorage.setItem(CHECKOUT_KEY_STORAGE, JSON.stringify(value));
    else window.sessionStorage.removeItem(CHECKOUT_KEY_STORAGE);
  } catch {
    // Tanpa storage, kunci tetap hidup selama halaman belum dimuat ulang.
  }
};

const cartSignatureOf = (cartValue) => Object.entries(cartValue || {}).flatMap(([id, line]) => {
  const item = getItem(id);
  if (!item) return [];
  const qty = typeof line === 'number' ? line : Number(line?.qty || 0);
  if (!Number.isFinite(qty) || qty < 1) return [];
  return [`${item.id}:${Math.floor(qty)}:${typeof line?.note === 'string' ? line.note : ''}`];
}).sort().join('|');

const normalizeCart = (saved) => {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {};
  return Object.fromEntries(Object.entries(saved).flatMap(([id, value]) => {
    const rawQty = typeof value === 'number' ? value : Number(value?.qty || 0);
    if (!Number.isFinite(rawQty) || rawQty < 1) return [];
    return [[id, { qty: Math.min(MAX_LINE_QTY, Math.floor(rawQty)), note: typeof value?.note === 'string' ? value.note : '' }]];
  }));
};

const timeFormatter = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' });
const dateFormatter = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const IS_TAURI = typeof window !== 'undefined' && Boolean(window.__TAURI_INTERNALS__ || window.isTauri);
const shortDate = (time) => {
  const date = new Date(Number(time));
  return Number.isFinite(date.getTime()) ? dateFormatter.format(date) : '—';
};
const formatCountdown = (seconds) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
const initials = (name) => name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]?.toUpperCase()).join('') || 'S';

const readStatusFromUrl = () => {
  try {
    const params = new URLSearchParams(window.location.search);
    const code = (params.get('order') || '').trim().slice(0, 64);
    if (!code) return null;
    return { code, token: (params.get('token') || '').trim().slice(0, 64) };
  } catch {
    return null;
  }
};

const orderErrorMessage = (error) => {
  const text = String(error?.message || error || '');
  if (text.includes('STOK_HABIS')) return 'Ada menu yang sedang habis. Perbarui keranjangmu.';
  if (text.includes('ITEM_TIDAK_ADA')) return 'Ada menu yang tidak tersedia lagi.';
  if (text.includes('QTY_TIDAK_VALID')) return 'Jumlah pesanan tidak valid.';
  if (text.includes('KERANJANG_KOSONG')) return 'Keranjangmu masih kosong.';
  if (text.includes('KERANJANG_TERLALU_BANYAK')) return 'Terlalu banyak item dalam satu pesanan.';
  if (text.includes('METODE_TIDAK_VALID')) return 'Metode pembayaran tidak didukung.';
  if (text.includes('MEJA_TIDAK_VALID')) return 'Nomor meja tidak valid.';
  if (text.includes('TERLALU_BANYAK_PERMINTAAN')) return 'Terlalu banyak pesanan dalam waktu singkat. Tunggu sebentar lalu coba lagi.';
  if (text.includes('TIDAK_TERAUTENTIKASI') || text.includes('SESI_TIDAK_TERSEDIA')) return 'Sesi belum siap. Periksa koneksi lalu coba lagi.';
  if (/anonymous.*(disabled|not allowed)|anonymous sign-ins are disabled/i.test(text)) return 'Login anonim belum diaktifkan di server. Hubungi admin kantin.';
  if (/does not exist|schema cache|could not find the function/i.test(text)) return 'Backend SUKAntin belum dikonfigurasi. Hubungi admin kantin.';
  if (/failed to fetch|networkerror|load failed|offline/i.test(text)) return 'Tidak ada koneksi. Periksa jaringan lalu coba lagi.';
  return 'Pesanan gagal dibuat. Periksa koneksi lalu coba lagi.';
};

// Pertahankan pesanan optimistis yang belum muncul di server (mis. fetch balapan dengan create).
const mergeRemoteOrders = (remote, local) => {
  const ids = new Set(remote.map((order) => order.id));
  const pending = local.filter((order) => order?.pendingSync && !ids.has(order.id) && Date.now() - Number(order.createdAt || 0) < PENDING_ORDER_TTL);
  return [...pending, ...remote];
};

const shareBaseUrl = () => resolveShareBaseUrl({
  configured: import.meta.env.VITE_PUBLIC_APP_URL || '',
  isTauri: IS_TAURI,
  // Di dalam Tauri window.location bukan alamat web yang bisa dibagikan.
  origin: typeof window === 'undefined' ? '' : window.location.origin,
  pathname: typeof window === 'undefined' ? '/' : window.location.pathname,
});

function FoodImage({ src, emoji = '🍽️', alt = '', className = '' }) {
  // Simpan src yang gagal dimuat: sumber baru otomatis dianggap belum rusak tanpa effect.
  const [brokenSrc, setBrokenSrc] = useState(null);
  // '/images/...' perlu prefix BASE_URL agar benar di subpath (GitHub Pages) dan di root (Tauri).
  const resolved = assetUrl(src);
  return (
    <div className={`food-image ${className}`} role={alt ? 'img' : undefined} aria-label={alt || undefined}>
      <span className="food-fallback" aria-hidden="true">{emoji}</span>
      {resolved && brokenSrc !== resolved && <img src={resolved} alt="" loading="lazy" onError={() => setBrokenSrc(resolved)} />}
    </div>
  );
}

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

function PageHeader({ title, back = true, onBack, right, eyebrow }) {
  return (
    <header className="page-header">
      {back ? <button className="header-icon" type="button" onClick={onBack} aria-label="Kembali"><ArrowLeft size={20} /></button> : <span className="header-spacer" />}
      <div className="page-heading">
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
      </div>
      <div className="header-right">{right || <span className="header-spacer" />}</div>
    </header>
  );
}

function SectionHeading({ title, subtitle, action, onAction }) {
  return (
    <div className="section-heading">
      <div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
      {action && <button className="text-link" type="button" onClick={onAction}>{action}<ChevronRight size={15} /></button>}
    </div>
  );
}

function MenuItemCard({ item, qty, isFavorite, onOpen, onFavorite, onAdd, onMinus, compact = false }) {
  const stall = getStall(item.stall);
  return (
    <article className={`menu-card ${compact ? 'menu-card-compact' : ''} ${!item.available ? 'is-sold' : ''}`}>
      <button className="menu-card-photo-button" type="button" onClick={() => onOpen(item)} aria-label={`Detail ${item.name}`}>
        <FoodImage src={item.image} emoji={item.emoji} alt={item.name} className="menu-card-photo" />
        {!item.available && <span className="sold-overlay">Habis</span>}
      </button>
      <div className="menu-card-info">
        <div className="menu-card-topline"><span className="stall-pill" style={{ '--stall-color': stall?.color }}>{stall?.name}</span>{item.popular && <span className="popular-mini"><Sparkles size={11} /> Favorit</span>}</div>
        <button className="menu-title-button" type="button" onClick={() => onOpen(item)}><h3>{item.name}</h3></button>
        <p className="menu-description">{item.description}</p>
        <div className="menu-card-bottom">
          <div><strong className="price">{money(item.price, true)}</strong><span className="prep-time"><Clock3 size={12} /> {item.prepMinutes} mnt</span></div>
          {item.available && (qty > 0 ? (
            <div className="mini-stepper" aria-label={`Jumlah ${item.name}`}>
              <button type="button" onClick={() => onMinus(item)} aria-label={`Kurangi ${item.name}`}><Minus size={14} /></button>
              <span>{qty}</span>
              <button type="button" onClick={() => onAdd(item, true)} aria-label={`Tambah ${item.name}`}><Plus size={14} /></button>
            </div>
          ) : <button className="add-button" type="button" onClick={() => onAdd(item, false)} aria-label={`Tambah ${item.name} ke keranjang`}><Plus size={18} /></button>)}
        </div>
      </div>
      <button className={`favorite-button ${isFavorite ? 'is-favorite' : ''}`} type="button" onClick={() => onFavorite(item.id)} aria-label={isFavorite ? `Hapus ${item.name} dari favorit` : `Simpan ${item.name} ke favorit`} aria-pressed={isFavorite}>
        <Heart size={16} fill={isFavorite ? 'currentColor' : 'none'} />
      </button>
    </article>
  );
}

function StallCard({ stall, rating, onClick }) {
  return (
    <button className="stall-card" type="button" onClick={() => onClick(stall.id)}>
      <div className="stall-photo-wrap">
        <FoodImage src={stall.image} emoji={stall.emoji} alt={stall.category} className="stall-photo" />
        <span className="open-label"><i /> Buka</span>
        <span className="stall-letter" style={{ '--stall-color': stall.color }}>Kantin {stall.id}</span>
      </div>
      <div className="stall-card-copy">
        <div className="stall-card-title"><h3>{stall.name}</h3><span className="rating-label"><Star size={12} fill="currentColor" /> {rating ?? '—'}</span></div>
        <p>{stall.category}</p>
        <div className="stall-card-meta"><span><Clock3 size={12} /> {stall.estimate} mnt</span><span><Utensils size={12} /> Antrean {stall.queue}</span></div>
      </div>
    </button>
  );
}

function BottomNavigation({ active, count, onNavigate }) {
  const links = [
    { id: 'home', title: 'Beranda', Icon: House },
    { id: 'menu', title: 'Jelajah', Icon: Compass },
    { id: 'orders', title: 'Pesanan', Icon: ReceiptText },
    { id: 'cart', title: 'Keranjang', Icon: ShoppingBag },
  ];
  return (
    <nav className="bottom-nav" aria-label="Navigasi utama">
      {links.map(({ id, title, Icon }) => (
        <button key={id} type="button" className={active === id ? 'active' : ''} onClick={() => onNavigate(id)} aria-current={active === id ? 'page' : undefined}>
          <span className="nav-icon-wrap"><Icon size={21} strokeWidth={active === id ? 2.5 : 2} />{id === 'cart' && count > 0 && <i className="nav-count" key={count}>{count > 99 ? '99+' : count}</i>}</span>
          <span>{title}</span>
        </button>
      ))}
    </nav>
  );
}

function Sheet({ children, onClose, label = 'Dialog' }) {
  const sheetRef = useRef(null);
  useEffect(() => {
    const node = sheetRef.current;
    const previousFocus = document.activeElement;
    const focusable = () => (node
      ? [...node.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((element) => !element.disabled && element.offsetParent !== null)
      : []);
    node?.focus();
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const elements = focusable();
      if (!elements.length) {
        event.preventDefault();
        node?.focus();
        return;
      }
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === node)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (previousFocus && typeof previousFocus.focus === 'function') previousFocus.focus();
    };
  }, [onClose]);
  return (
    <div className="sheet-scrim" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="bottom-sheet" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} ref={sheetRef}>
        <div className="sheet-handle" />
        <button className="sheet-close" type="button" onClick={onClose} aria-label="Tutup"><X size={19} /></button>
        {children}
      </section>
    </div>
  );
}

// QR simulasi berisi ratusan elemen; memo supaya tidak dihitung ulang tiap detik hitung mundur.
const QRPreview = memo(function QRPreview() {
  const size = 29;
  const isFinder = (x, y, left, top) => x >= left && x < left + 7 && y >= top && y < top + 7;
  const isDark = (x, y) => {
    for (const [left, top] of [[0, 0], [22, 0], [0, 22]]) {
      if (isFinder(x, y, left, top)) {
        const dx = x - left; const dy = y - top;
        return dx === 0 || dx === 6 || dy === 0 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4);
      }
    }
    return ((x * 17 + y * 11 + x * y * 7 + (x ^ y)) % 13) < 6;
  };
  return (
    <svg className="qr-preview" viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Ilustrasi kode QR simulasi">
      <rect width={size} height={size} fill="#fff" />
      {Array.from({ length: size * size }, (_, index) => {
        const x = index % size; const y = Math.floor(index / size);
        return isDark(x, y) ? <rect key={index} x={x} y={y} width="1" height="1" rx="0.08" fill="#21242B" /> : null;
      })}
      <rect x="11" y="11" width="7" height="7" rx="1.5" fill="#fff" />
      <rect x="12.1" y="12.1" width="4.8" height="4.8" rx="1" fill="#D9470F" />
    </svg>
  );
});

function ScannerView({ onDetected, onInvalid }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const scanTimerRef = useRef(null);
  const busyRef = useRef(false);
  const mountedRef = useRef(true);
  const startingRef = useRef(false);
  const cameraEpochRef = useRef(0);
  const [cameraState, setCameraState] = useState('idle');
  const [cameraMessage, setCameraMessage] = useState('');
  const [manualTable, setManualTable] = useState('');
  const [detectorAvailable, setDetectorAvailable] = useState(typeof window !== 'undefined' && 'BarcodeDetector' in window);

  const stopCamera = useCallback(() => {
    cameraEpochRef.current += 1;
    if (scanTimerRef.current) window.clearInterval(scanTimerRef.current);
    scanTimerRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraState('idle');
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (scanTimerRef.current) window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, []);

  const parseCode = useCallback((value) => {
    const match = String(value).match(/(?:SUKANTIN[\s:/_-]*)?(?:MEJA|TABLE|M)[\s:/_-]*(\d{1,3})/i);
    const number = Number(match?.[1]);
    if (number >= 1 && number <= 99) onDetected(number);
    else onInvalid('QR tidak dikenali. Pastikan kode meja berasal dari SUKAntin.');
    stopCamera();
  }, [onDetected, onInvalid, stopCamera]);

  const startCamera = async () => {
    if (startingRef.current || cameraState === 'on') return;
    startingRef.current = true;
    setCameraMessage('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraState('error');
      setCameraMessage('Browser ini belum mendukung akses kamera. Masukkan nomor meja secara manual.');
      startingRef.current = false;
      return;
    }
    const epoch = cameraEpochRef.current;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      if (!mountedRef.current || epoch !== cameraEpochRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      setCameraState('on');
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      if (!mountedRef.current || epoch !== cameraEpochRef.current) return;
      if ('BarcodeDetector' in window) {
        try {
          const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
          scanTimerRef.current = window.setInterval(async () => {
            if (!videoRef.current || busyRef.current || videoRef.current.readyState < 2) return;
            busyRef.current = true;
            try {
              const codes = await detector.detect(videoRef.current);
              if (mountedRef.current && codes?.[0]?.rawValue) parseCode(codes[0].rawValue);
            } catch { /* Camera remains available for manual entry. */ }
            busyRef.current = false;
          }, 750);
        } catch {
          setDetectorAvailable(false);
          setCameraMessage('Pembaca QR tidak tersedia di browser ini. Gunakan nomor meja manual di bawah.');
        }
      } else {
        setDetectorAvailable(false);
        setCameraMessage('Browser belum menyediakan pembaca QR otomatis. Kamu tetap bisa memasukkan nomor meja di bawah.');
      }
    } catch (error) {
      if (!mountedRef.current || epoch !== cameraEpochRef.current) return;
      setCameraState('error');
      setCameraMessage(error?.name === 'NotAllowedError' ? 'Izin kamera belum diberikan. Masukkan nomor meja secara manual.' : 'Kamera tidak dapat dibuka di perangkat ini. Masukkan nomor meja secara manual.');
    } finally {
      startingRef.current = false;
    }
  };

  const submitManual = (event) => {
    event.preventDefault();
    const number = Number(manualTable);
    if (!Number.isInteger(number) || number < 1 || number > 99) {
      onInvalid('Nomor meja harus di antara 1 sampai 99.');
      return;
    }
    onDetected(number);
    stopCamera();
  };

  return (
    <div className="scan-content">
      <div className={`scanner-window ${cameraState === 'on' ? 'camera-on' : ''}`}>
        <video ref={videoRef} autoPlay muted playsInline aria-label="Tampilan kamera untuk scan QR meja" />
        {cameraState !== 'on' && <div className="scanner-placeholder"><div className="scan-illustration"><QrCode size={76} strokeWidth={1.3} /><ScanLine className="scan-mark" size={29} /></div><span>Posisikan QR meja di dalam bingkai</span></div>}
        <span className="scan-corner corner-tl" /><span className="scan-corner corner-tr" /><span className="scan-corner corner-bl" /><span className="scan-corner corner-br" />
        {cameraState === 'on' && <span className="scan-laser" />}
      </div>
      <h2>Arahkan kamera ke QR meja</h2>
      <p className="body-muted">Pastikan seluruh kode QR terlihat jelas di dalam kotak.</p>
      {cameraMessage && <div className={`inline-notice ${cameraState === 'error' ? 'notice-warning' : ''}`}><Info size={16} />{cameraMessage}</div>}
      {cameraState !== 'on' ? <button className="button button-primary scan-activate" type="button" onClick={startCamera}><Camera size={17} /> Aktifkan kamera</button> : <button className="button button-secondary scan-activate" type="button" onClick={stopCamera}><X size={17} /> Matikan kamera</button>}
      {!detectorAvailable && <p className="scanner-support"><ShieldCheck size={14} /> Scan otomatis bergantung dukungan browser. Nomor meja manual selalu tersedia.</p>}
      <form className="manual-table-form" onSubmit={submitManual}>
        <label htmlFor="manual-table">Atau masukkan nomor meja</label>
        <div className="manual-table-input"><MapPin size={17} /><input id="manual-table" inputMode="numeric" pattern="[0-9]*" min="1" max="99" placeholder="Contoh: 10" value={manualTable} onChange={(event) => setManualTable(event.target.value)} /><button className="button button-primary" type="submit">Pakai meja</button></div>
      </form>
      {DEMO_MODE && <button className="demo-scan-link" type="button" onClick={() => onDetected(10)}>Coba simulasi scan Meja 10</button>}
    </div>
  );
}

export function App() {
  const [initialStatus] = useState(() => readStatusFromUrl());
  const [page, setPage] = useState(() => (initialStatus ? 'orderStatus' : 'home'));
  const [cart, setCart] = useState(() => normalizeCart(safeParse(STORAGE.cart, {})));
  const [orders, setOrders] = useState(() => {
    const value = safeParse(STORAGE.orders, []);
    if (!Array.isArray(value)) return [];
    // pendingSync hanya berlaku untuk sesi berjalan; jangan dibawa dari localStorage.
    const seen = new Set();
    return value.flatMap((order) => {
      if (!order || typeof order !== 'object' || !order.id || seen.has(order.id)) return [];
      seen.add(order.id);
      const next = {
        ...order,
        lines: Array.isArray(order.lines) ? order.lines : [],
        stallIds: Array.isArray(order.stallIds) ? order.stallIds : [],
        history: Array.isArray(order.history) ? order.history : [],
      };
      delete next.pendingSync;
      return [next];
    });
  });
  const [favorites, setFavorites] = useState(() => { const value = safeParse(STORAGE.favorites, []); return Array.isArray(value) ? [...new Set(value.filter((id) => typeof id === 'string'))] : []; });
  const [ratings, setRatings] = useState(() => {
    const value = safeParse(STORAGE.ratings, []);
    return Array.isArray(value) ? value.filter((rating) => {
      const stars = Number(rating?.stars);
      return rating && typeof rating === 'object' && rating.stallId && Number.isInteger(stars) && stars >= 1 && stars <= 5;
    }) : [];
  });
  const [profileName, setProfileName] = useState(() => { const value = safeParse(STORAGE.profile, ''); return typeof value === 'string' ? value.slice(0, 32) : ''; });
  const [notificationsEnabled, setNotificationsEnabled] = useState(() => safeParse(STORAGE.notifications, true) !== false);
  const [menuQuery, setMenuQuery] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [stallFilter, setStallFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('semua');
  const [sortOrder, setSortOrder] = useState('recommended');
  const [searchStall, setSearchStall] = useState('all');
  const [showAvailableOnly, setShowAvailableOnly] = useState(false);
  const [selectedStall, setSelectedStall] = useState('A');
  const [stallOrigin, setStallOrigin] = useState('home');
  const [returnPage, setReturnPage] = useState('home');
  const [activeOrderId, setActiveOrderId] = useState(null);
  const [orderOrigin, setOrderOrigin] = useState('orders');
  const [paymentMethod, setPaymentMethod] = useState('QRIS');
  const [paymentExpiresAt, setPaymentExpiresAt] = useState(null);
  const [paymentSeconds, setPaymentSeconds] = useState(600);
  const [paymentOrders, setPaymentOrders] = useState([]);
  const [paymentTotal, setPaymentTotal] = useState(0);
  // true hanya bila server menyatakan Midtrans belum dikonfigurasi (mode demo).
  // Saat gateway aktif, status LUNAS HANYA boleh datang dari webhook/realtime.
  const [paymentDemo, setPaymentDemo] = useState(false);
  const [paymentUnavailable, setPaymentUnavailable] = useState(false);
  const [midtransPayment, setMidtransPayment] = useState(null);
  const [statusLookup, setStatusLookup] = useState(() => initialStatus || { code: '', token: '' });
  const [statusResult, setStatusResult] = useState(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusError, setStatusError] = useState('');
  const [statusOrigin, setStatusOrigin] = useState('orders');
  const [catalogVersion, setCatalogVersion] = useState(0);
  const [placing, setPlacing] = useState(false);
  const [sessionEpoch, setSessionEpoch] = useState(0);
  const paymentExpiredForRef = useRef(null);
  const paymentFlowRef = useRef(0);
  const statusRequestRef = useRef(0);
  const resetEpochRef = useRef(0);
  const [selectedTable, setSelectedTable] = useState(() => { const value = safeParse(STORAGE.table, null); return Number.isInteger(value) && value > 0 && value < 100 ? value : null; });
  const [pendingTable, setPendingTable] = useState(null);
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState('');
  const [toastId, setToastId] = useState(0);
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' ? true : navigator.onLine);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [cameraInvalidMessage, setCameraInvalidMessage] = useState('');
  const [detailQty, setDetailQty] = useState(1);
  const [detailNote, setDetailNote] = useState('');
  const [editingNote, setEditingNote] = useState('');
  const [ratingTarget, setRatingTarget] = useState(null);
  const [ratingStars, setRatingStars] = useState(0);
  const [ratingComment, setRatingComment] = useState('');
  const [cancelReason, setCancelReason] = useState('Salah menu / salah jumlah pesanan');
  const [cancelOtherText, setCancelOtherText] = useState('');
  const [orderTab, setOrderTab] = useState('active');
  const [profileDraft, setProfileDraft] = useState('');
  const scrollRef = useRef(null);
  const pageRef = useRef(page);
  const pageStackRef = useRef(page === 'home' ? ['home'] : ['home', page]);
  const modalRef = useRef(null);
  const toastTimer = useRef(null);
  const checkoutKeyRef = useRef(null);
  const placingRef = useRef(false);
  const ratingSavingRef = useRef(false);

  const cartLines = useMemo(() => Object.entries(cart).flatMap(([id, line]) => {
    const item = getItem(id);
    if (!item) return [];
    const qty = typeof line === 'number' ? line : Number(line?.qty || 0);
    if (!Number.isFinite(qty) || qty < 1) return [];
    return [{ item, qty: Math.min(MAX_LINE_QTY, Math.floor(qty)), note: typeof line?.note === 'string' ? line.note : '' }];
  }), [cart, catalogVersion]);
  const cartCount = useMemo(() => cartLines.reduce((total, line) => total + line.qty, 0), [cartLines]);
  const cartTotal = useMemo(() => cartLines.reduce((total, line) => total + line.item.price * line.qty, 0), [cartLines]);
  const cartStallIds = useMemo(() => [...new Set(cartLines.map((line) => line.item.stall))], [cartLines]);
  const cartSignature = useMemo(() => cartSignatureOf(cart), [cart, catalogVersion]);
  const favoriteItems = useMemo(() => menuItems.filter((item) => favorites.includes(item.id)), [favorites, catalogVersion]);
  const stallRatings = useMemo(() => {
    const totals = new Map();
    for (const rating of ratings) {
      const entry = totals.get(rating.stallId) || { sum: 0, count: 0 };
      entry.sum += Number(rating.stars) || 0;
      entry.count += 1;
      totals.set(rating.stallId, entry);
    }
    return totals;
  }, [ratings]);
  const detailOrder = orders.find((order) => order.id === activeOrderId) || null;
  const activeTab = page === 'profile' ? '' : ['menu', 'stall', 'favorites'].includes(page) ? 'menu' : ['orders', 'orderDetail', 'orderStatus', 'rating'].includes(page) ? 'orders' : ['cart', 'checkout', 'payment'].includes(page) ? 'cart' : page === 'search' ? 'menu' : 'home';

  useEffect(() => safeStore(STORAGE.cart, cart), [cart]);
  useEffect(() => safeStore(STORAGE.orders, orders), [orders]);

  useEffect(() => {
    // Mode demo tidak pernah menghubungi database; katalog lokal sudah cukup.
    if (DEMO_MODE || !online) return undefined;
    let active = true;
    let timer = null;
    const refresh = () => {
      loadCatalog().then(({ stalls: remoteStalls, items: remoteItems }) => {
        if (!active) return;
        if (applyCatalog(remoteStalls, remoteItems)) setCatalogVersion((value) => value + 1);
      }).catch(() => { /* Katalog lokal tetap dipakai saat offline. */ });
    };
    // Banyak event realtime berdekatan cukup memicu satu fetch.
    const schedule = () => {
      if (!active) return;
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => { timer = null; refresh(); }, 300);
    };
    refresh();
    const unsubscribe = subscribeCatalog(schedule);
    // Fallback saat realtime tidak tersedia: segarkan ketika tab kembali fokus.
    window.addEventListener('focus', schedule);
    return () => {
      active = false;
      if (timer) window.clearTimeout(timer);
      unsubscribe();
      window.removeEventListener('focus', schedule);
    };
  }, [online]);

  useEffect(() => {
    if (DEMO_MODE) return undefined;
    let active = true;
    let unsubscribe = () => {};
    let refreshTimer = null;
    const refreshOrders = async () => {
      if (!active) return;
      const epoch = resetEpochRef.current;
      try {
        const remoteOrders = await fetchOrders();
        if (!active || epoch !== resetEpochRef.current) return;
        setOrders((previous) => mergeRemoteOrders(remoteOrders, previous));
      } catch { /* Offline: daftar lokal tetap dipakai. */ }
    };
    // Banyak event realtime dalam waktu singkat cukup memicu satu fetch.
    const scheduleRefresh = () => {
      if (!active) return;
      if (refreshTimer) window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => {
        refreshTimer = null;
        refreshOrders();
      }, 400);
    };
    const start = async () => {
      if (!online) return;
      await ensureSession().catch(() => { /* Sesi dibuat saat operasi berikutnya. */ });
      if (!active) return;
      await refreshOrders();
      if (!active) return;
      try { unsubscribe = subscribeOrders(scheduleRefresh); } catch { /* Realtime tidak tersedia. */ }
      if (!active) unsubscribe();
    };
    start();
    return () => {
      active = false;
      if (refreshTimer) window.clearTimeout(refreshTimer);
      unsubscribe();
    };
  }, [sessionEpoch, online]);
  useEffect(() => safeStore(STORAGE.favorites, favorites), [favorites]);
  useEffect(() => safeStore(STORAGE.ratings, ratings), [ratings]);
  useEffect(() => safeStore(STORAGE.profile, profileName), [profileName]);
  useEffect(() => safeStore(STORAGE.notifications, notificationsEnabled), [notificationsEnabled]);
  useEffect(() => safeStore(STORAGE.table, selectedTable), [selectedTable]);

  useEffect(() => {
    try {
      const state = window.history.state || {};
      window.history.replaceState({ ...state, sukantinPage: pageRef.current }, '', window.location.href);
    } catch { /* Navigation stays usable if the browser restricts history state. */ }
    const onPopState = (event) => {
      if (modalRef.current) {
        modalRef.current = null;
        setModal(null);
        return;
      }
      const nextPage = event.state?.sukantinPage || 'home';
      const previousIndex = pageStackRef.current.lastIndexOf(nextPage);
      pageStackRef.current = previousIndex >= 0 ? pageStackRef.current.slice(0, previousIndex + 1) : [...pageStackRef.current, nextPage];
      pageRef.current = nextPage;
      setPage(nextPage);
      setModal(null);
      if (scrollRef.current) scrollRef.current.scrollTop = 0;
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const onlineHandler = () => setOnline(true);
    const offlineHandler = () => setOnline(false);
    window.addEventListener('online', onlineHandler);
    window.addEventListener('offline', offlineHandler);
    return () => {
      window.removeEventListener('online', onlineHandler);
      window.removeEventListener('offline', offlineHandler);
    };
  }, []);

  useEffect(() => {
    if ('serviceWorker' in navigator && import.meta.env.PROD && !IS_TAURI) {
      navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
    }
    const installHandler = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    window.addEventListener('beforeinstallprompt', installHandler);
    return () => window.removeEventListener('beforeinstallprompt', installHandler);
  }, []);

  useEffect(() => {
    if (page !== 'payment' || !paymentExpiresAt) return undefined;
    const tick = () => {
      const secondsLeft = Math.max(0, Math.ceil((paymentExpiresAt - Date.now()) / 1000));
      setPaymentSeconds(secondsLeft);
      if (secondsLeft === 0 && paymentExpiredForRef.current !== paymentExpiresAt) {
        paymentExpiredForRef.current = paymentExpiresAt;
        if (!modalRef.current && !window.history.state?.sukantinModal) {
          try { window.history.pushState({ sukantinPage: pageRef.current, sukantinModal: true }, '', window.location.href); } catch { /* Expiry sheet remains available. */ }
        }
        modalRef.current = { type: 'paymentExpired' };
        setModal({ type: 'paymentExpired' });
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [page, paymentExpiresAt]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- isi draft saat halaman profil dibuka
    if (page === 'profile') setProfileDraft(profileName);
  }, [page, profileName]);

  const notify = useCallback((message) => {
    setToast(message);
    setToastId((value) => value + 1);
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 2500);
    return () => window.clearTimeout(toastTimer.current);
  }, [toast, toastId]);

  const openModal = useCallback((type, data = {}) => {
    if (!modalRef.current && !window.history.state?.sukantinModal) {
      try { window.history.pushState({ sukantinPage: pageRef.current, sukantinModal: true }, '', window.location.href); } catch { /* Modal still works without history integration. */ }
    }
    const nextModal = { type, ...data };
    modalRef.current = nextModal;
    setModal(nextModal);
  }, []);
  const closeModal = useCallback(() => {
    const hadModal = Boolean(modalRef.current);
    modalRef.current = null;
    setModal(null);
    if (hadModal && window.history.state?.sukantinModal) {
      try { window.history.back(); } catch { /* Dismissing the sheet must never block the app. */ }
    }
  }, []);

  const navigate = useCallback((nextPage) => {
    modalRef.current = null;
    setModal(null);
    const hasModalEntry = Boolean(window.history.state?.sukantinModal);
    if (pageRef.current !== nextPage) {
      pageStackRef.current.push(nextPage);
      try {
        if (hasModalEntry) window.history.replaceState({ sukantinPage: nextPage }, '', window.location.href);
        else window.history.pushState({ sukantinPage: nextPage }, '', window.location.href);
      } catch { /* Keep internal navigation available. */ }
    } else if (hasModalEntry) {
      try { window.history.replaceState({ sukantinPage: nextPage }, '', window.location.href); } catch { /* Ignore unavailable history APIs. */ }
    }
    pageRef.current = nextPage;
    setPage(nextPage);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, []);

  const backTo = useCallback((targetPage) => {
    const stack = pageStackRef.current;
    if (stack.length > 1 && stack[stack.length - 2] === targetPage) {
      window.history.back();
    } else {
      navigate(targetPage);
    }
  }, [navigate]);

  useEffect(() => {
    if (page !== 'payment' || !midtransPayment) return undefined;
    let stopped = false;
    let busy = false;
    const poll = async () => {
      if (busy) return;
      busy = true;
      try {
        const payment = await fetchPayment(midtransPayment.orderId);
        if (stopped || !payment) return;
        if (payment.status === 'PAID') {
          stopped = true;
          paymentFlowRef.current += 1;
          setOrders((previous) => previous.map((order) => order.id === midtransPayment.orderId ? { ...order, paymentStatus: 'LUNAS' } : order));
          setPaymentExpiresAt(null);
          setPaymentOrders([]);
          setPaymentTotal(0);
          setMidtransPayment(null);
          navigate('orderDetail');
          openModal('paymentSuccess', { orderId: midtransPayment.orderId, orderCode: midtransPayment.orderCode });
        } else if (payment.status === 'FAILED') {
          stopped = true;
          paymentFlowRef.current += 1;
          setPaymentExpiresAt(null);
          setMidtransPayment(null);
          openModal('paymentFail');
        } else if (payment.status === 'REFUNDED') {
          stopped = true;
          paymentFlowRef.current += 1;
          setOrders((previous) => previous.map((order) => order.id === midtransPayment.orderId ? { ...order, paymentStatus: 'DIKEMBALIKAN' } : order));
          setPaymentExpiresAt(null);
          setPaymentOrders([]);
          setPaymentTotal(0);
          setMidtransPayment(null);
          navigate('orders');
          notify('Pembayaran dikembalikan oleh penyedia.');
        }
      } catch { /* Coba lagi di putaran berikutnya. */ } finally {
        busy = false;
      }
    };
    poll();
    const timer = window.setInterval(poll, 3000);
    return () => { stopped = true; window.clearInterval(timer); };
  }, [page, midtransPayment, navigate, openModal, notify]);

  const openSearch = (initial = '') => {
    setReturnPage(page === 'search' ? returnPage : page);
    setSearchQuery(initial);
    setSearchStall('all');
    navigate('search');
  };

  const openStall = (id) => {
    setStallOrigin(page === 'menu' ? 'menu' : 'home');
    setSelectedStall(id);
    setMenuQuery('');
    navigate('stall');
  };

  const openOrder = (orderId, origin = 'orders') => {
    setActiveOrderId(orderId);
    setOrderOrigin(origin);
    navigate('orderDetail');
  };

  const loadOrderStatus = async (code, token) => {
    const cleanCode = String(code || '').trim();
    const cleanToken = String(token || '').trim();
    if (DEMO_MODE) {
      // Demo sepenuhnya lokal: token struk tidak dipakai.
      const local = cleanCode ? orders.find((order) => String(order.orderCode || '').toUpperCase() === cleanCode.toUpperCase()) : null;
      setStatusLoading(false);
      setStatusResult(local ? {
        ...local,
        order_code: local.orderCode,
        payment_method: local.paymentMethod,
        payment_status: local.paymentStatus,
        table_number: local.table,
        events: [],
      } : null);
      setStatusError(local ? '' : 'Pesanan demo tidak ditemukan di perangkat ini.');
      return;
    }
    if (!cleanCode || !cleanToken) {
      setStatusResult(null);
      setStatusError('Kode pesanan dan token dari struk diperlukan.');
      return;
    }
    const request = ++statusRequestRef.current;
    setStatusLoading(true);
    setStatusError('');
    setStatusResult(null);
    try {
      const result = await getOrderStatus(cleanCode, cleanToken);
      if (statusRequestRef.current !== request) return;
      setStatusResult(result || null);
      if (!result) setStatusError('Pesanan tidak ditemukan. Periksa kode dan token dari struk.');
    } catch {
      if (statusRequestRef.current !== request) return;
      setStatusResult(null);
      setStatusError('Gagal memuat status. Periksa koneksi lalu coba lagi.');
    } finally {
      if (statusRequestRef.current === request) setStatusLoading(false);
    }
  };

  const updateStatusLookup = (field, value) => {
    // Hasil request lama tidak boleh menimpa input yang sedang diedit.
    statusRequestRef.current += 1;
    setStatusLoading(false);
    setStatusLookup((previous) => ({ ...previous, [field]: value }));
    setStatusResult(null);
    setStatusError('');
  };

  const openStatusCheck = (order = null) => {
    const receipt = order ? getReceipt(order.id) : null;
    const code = order?.orderCode || receipt?.code || '';
    const token = receipt?.token || '';
    setStatusOrigin(order ? 'orderDetail' : 'orders');
    setStatusLookup({ code, token });
    setStatusResult(null);
    setStatusError('');
    navigate('orderStatus');
    if (code && (token || DEMO_MODE)) loadOrderStatus(code, token);
    else if (order) setStatusError('Token pesanan tidak tersimpan di perangkat ini. Masukkan token dari struk.');
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- muat status dari URL sekali saat mount
    if (initialStatus?.code) loadOrderStatus(initialStatus.code, initialStatus.token);
    // Hanya sekali saat aplikasi dibuka dari tautan struk.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // Token struk tidak pernah ditulis ke address bar; tautan hanya dibuat saat
    // pengguna membagikan struk (shareOrder). Saat meninggalkan halaman status,
    // sisa parameter dari tautan yang tadi dibuka ikut dibersihkan.
    if (page === 'orderStatus') return;
    try {
      const url = new URL(window.location.href);
      if (!url.searchParams.has('order') && !url.searchParams.has('token')) return;
      url.searchParams.delete('order');
      url.searchParams.delete('token');
      window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
    } catch { /* URL tetap bisa dipakai walau history dibatasi. */ }
  }, [page]);

  const openItemDetails = (item) => {
    const oldLine = cart[item.id];
    setDetailQty(1);
    setDetailNote(oldLine && typeof oldLine !== 'number' ? oldLine.note || '' : '');
    openModal('item', { item });
  };

  const addLine = (item, quantity = 1, note = null) => {
    if (!item.available) {
      notify('Menu ini sedang habis.');
      return;
    }
    const current = cart[item.id];
    const oldQty = current ? (typeof current === 'number' ? current : current.qty) : 0;
    if (oldQty >= MAX_LINE_QTY) {
      notify(`Maksimal ${MAX_LINE_QTY} porsi per menu.`);
      return;
    }
    setCart((previous) => {
      const line = previous[item.id];
      const qty = line ? (typeof line === 'number' ? line : line.qty) : 0;
      if (qty >= MAX_LINE_QTY) return previous;
      const oldNote = line && typeof line !== 'number' ? line.note || '' : '';
      const added = Math.min(Math.max(1, quantity), MAX_LINE_QTY - qty);
      return { ...previous, [item.id]: { qty: qty + added, note: note === null ? oldNote : note } };
    });
    notify(`${item.name} ditambahkan ke keranjang`);
  };

  const setLineQty = (id, quantity) => {
    const raw = Math.floor(Number(quantity) || 0);
    const nextQty = Math.min(MAX_LINE_QTY, raw);
    if (raw > MAX_LINE_QTY) notify(`Maksimal ${MAX_LINE_QTY} porsi per menu.`);
    setCart((previous) => {
      const next = { ...previous };
      if (nextQty <= 0) delete next[id];
      else {
        const old = previous[id];
        next[id] = { qty: nextQty, note: typeof old === 'number' ? '' : old?.note || '' };
      }
      return next;
    });
  };

  const toggleFavorite = (id) => {
    const exists = favorites.includes(id);
    setFavorites((previous) => previous.includes(id)
      ? previous.filter((favoriteId) => favoriteId !== id)
      : [...new Set([...previous, id])]);
    notify(exists ? 'Menu dihapus dari favorit.' : 'Menu disimpan ke favorit.');
  };

  const getRatingForStall = (stallId) => {
    const userRatings = stallRatings.get(stallId);
    if (userRatings?.count) return (userRatings.sum / userRatings.count).toFixed(1);
    const base = getStall(stallId)?.rating;
    return base ? base.toFixed(1) : null;
  };

  // Baris pesanan memakai data dari server (nama/harga saat dipesan); katalog hanya fallback.
  const getOrderLines = (order) => (Array.isArray(order?.lines) ? order.lines : []).flatMap((line) => {
    const itemId = line?.itemId || line?.menu_id || line?.item_id || line?.id;
    const catalogItem = itemId ? getItem(itemId) : null;
    const name = (typeof line?.name === 'string' && line.name) || catalogItem?.name;
    if (!name) return [];
    const stallId = line?.stallId || line?.stall_id || catalogItem?.stall || null;
    const price = Number(line?.price ?? catalogItem?.price);
    const item = {
      ...(catalogItem || {}),
      id: itemId || catalogItem?.id || 'item',
      name,
      stall: stallId,
      price: Number.isFinite(price) ? price : 0,
      emoji: catalogItem?.emoji || '🍽️',
    };
    return [{ ...line, itemId, stallId, item }];
  });
  const getOrderStallIds = (order) => (Array.isArray(order?.stallIds) && order.stallIds.length
    ? order.stallIds
    : [...new Set(getOrderLines(order).map((line) => line.stallId || line.item.stall).filter(Boolean))]);
  const getStatusInfo = (order) => {
    const meta = orderStatusMeta[order.status] || orderStatusMeta.DITERIMA;
    if (order.status === 'MENUNGGU_PERSETUJUAN' && !order.cancellationReason) {
      return { ...meta, label: 'Menunggu konfirmasi', detail: 'Pesanan sudah dikirim ke kantin dan menunggu konfirmasi.' };
    }
    return meta;
  };
  const setOrder = (orderId, change) => setOrders((previous) => previous.map((order) => order.id === orderId ? { ...order, ...change } : order));

  // Kunci idempoten melekat pada isi keranjang: retry memakai kunci yang sama,
  // keranjang baru (isi berubah) memakai kunci baru.
  const newCheckoutKey = () => {
    if (!checkoutKeyRef.current) checkoutKeyRef.current = readStoredCheckoutKey();
    if (checkoutKeyRef.current?.signature !== cartSignature) {
      checkoutKeyRef.current = {
        signature: cartSignature,
        key: window.crypto?.randomUUID?.() || `SK-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
      };
      storeCheckoutKey(checkoutKeyRef.current);
    }
    return checkoutKeyRef.current.key;
  };

  const buildLocalOrders = (result, method) => {
    const now = Date.now();
    return (Array.isArray(result?.orders) ? result.orders : []).flatMap((entry) => {
      if (!entry?.id) return [];
      const stallId = entry.stall_id;
      // Retry idempoten bisa mengembalikan order lama; data server yang sudah ada menang.
      const existing = orders.find((order) => order.id === entry.id);
      return [{
        id: entry.id,
        orderCode: entry.order_code || existing?.orderCode || null,
        groupId: result.group_id || existing?.groupId || null,
        stallId: stallId || existing?.stallId || null,
        stallIds: stallId ? [stallId] : existing?.stallIds || [],
        lines: cartLines.filter((line) => line.item.stall === stallId).map(({ item, qty, note }) => ({ itemId: item.id, qty, note })),
        status: existing?.status || 'MENUNGGU_PERSETUJUAN',
        paymentMethod: existing?.paymentMethod || method,
        paymentStatus: existing?.paymentStatus || 'BELUM_LUNAS',
        cashPayments: existing?.cashPayments || (method === 'TUNAI' && stallId ? { [stallId]: false } : {}),
        table: existing?.table ?? selectedTable,
        total: Number(entry.total ?? existing?.total ?? 0),
        createdAt: existing?.createdAt || now,
        history: Array.isArray(existing?.history) && existing.history.length ? existing.history : [{ status: 'MENUNGGU_PERSETUJUAN', at: now }],
        note: existing?.note ?? null,
        pendingSync: !existing,
      }];
    });
  };

  // Mode demo (GitHub Pages): pesanan dibuat lokal tanpa server.
  const buildDemoOrders = (method) => {
    const now = Date.now();
    const groupId = window.crypto?.randomUUID?.() || `grup-${now}`;
    return cartStallIds.map((stallId) => {
      const stallLines = cartLines.filter((line) => line.item.stall === stallId);
      return {
        id: window.crypto?.randomUUID?.() || `pesanan-${now}-${stallId}`,
        orderCode: `SUKA-D${String(Math.floor(Math.random() * 1e5)).padStart(5, '0')}`,
        groupId,
        stallId,
        stallIds: [stallId],
        lines: stallLines.map(({ item, qty, note }) => ({ itemId: item.id, name: item.name, price: item.price, qty, note, stallId })),
        status: 'MENUNGGU_PERSETUJUAN',
        paymentMethod: method,
        paymentStatus: 'BELUM_LUNAS',
        cashPayments: method === 'TUNAI' ? { [stallId]: false } : {},
        table: selectedTable,
        total: stallLines.reduce((sum, line) => sum + line.item.price * line.qty, 0),
        createdAt: now,
        history: [{ status: 'MENUNGGU_PERSETUJUAN', at: now }],
        note: null,
        pendingSync: true,
      };
    });
  };

  const placeOrders = async (method) => {
    if (!cartLines.length || placingRef.current) return null;
    placingRef.current = true;
    setPlacing(true);
    const resetEpoch = resetEpochRef.current;
    try {
      const result = DEMO_MODE ? null : await createOrders({
        lines: cartLines,
        tableNumber: selectedTable,
        paymentMethod: method,
        idempotencyKey: newCheckoutKey(),
      });
      // Data demo direset saat request berjalan: jangan hidupkan lagi pesanan lama.
      if (resetEpochRef.current !== resetEpoch) return null;
      const created = DEMO_MODE ? buildDemoOrders(method) : buildLocalOrders(result, method);
      if (!created.length) throw new Error('Pesanan tidak terbentuk.');
      checkoutKeyRef.current = null;
      storeCheckoutKey(null);
      setOrders((previous) => {
        // Jangan menimpa baris server yang mungkin sudah masuk lewat realtime.
        const existing = new Set(previous.map((order) => order.id));
        return [...created.filter((order) => !existing.has(order.id)), ...previous];
      });
      setActiveOrderId(created[0].id);
      return created;
    } catch (error) {
      notify(orderErrorMessage(error));
      return null;
    } finally {
      placingRef.current = false;
      setPlacing(false);
    }
  };

  // Buka halaman pembayaran untuk sekumpulan pesanan dan minta tautan Midtrans
  // bila hanya ada satu pesanan (Snap dipanggil per order).
  const openPaymentFlow = (paymentOrdersToPay, method) => {
    const flow = ++paymentFlowRef.current;
    setPaymentOrders(paymentOrdersToPay.map((order) => order.id));
    setPaymentTotal(paymentOrdersToPay.reduce((sum, order) => sum + Number(order.total || 0), 0));
    setMidtransPayment(null);
    setPaymentDemo(false);
    setPaymentUnavailable(false);
    paymentExpiredForRef.current = null;
    setPaymentExpiresAt(Date.now() + 10 * 60 * 1000);
    setPaymentSeconds(600);
    setModal(null);
    navigate('payment');
    if (paymentOrdersToPay.length !== 1) return;
    const order = paymentOrdersToPay[0];
    (async () => {
      try {
        // Halaman pembayaran manual langsung tampil; tautan Midtrans menyusul tanpa menahan navigasi.
        const gateway = await startMidtransPayment({ orderId: order.id, method, customerName: profileName.trim() || undefined });
        if (paymentFlowRef.current !== flow || pageRef.current !== 'payment') return;
        if (gateway?.configured && gateway.redirect_url) {
          setMidtransPayment({ orderId: order.id, orderCode: order.orderCode, redirectUrl: gateway.redirect_url });
        } else if (gateway?.configured === false) {
          // Simulasi hanya untuk build demo; release tanpa gateway harus jujur.
          if (DEMO_MODE) setPaymentDemo(true);
          else {
            setPaymentUnavailable(true);
            setPaymentExpiresAt(null);
          }
        }
      } catch { /* Halaman pembayaran manual tetap tersedia. */ }
    })();
  };

  const proceedToPayment = async () => {
    if (!cartLines.length) return;
    const method = paymentMethod;
    // Midtrans dipanggil per pesanan (satu order per kantin), jadi keranjang
    // lintas kantin tidak bisa dibayar QRIS/VA sekaligus: pecah per kantin
    // atau pakai tunai.
    if (method !== 'TUNAI' && cartStallIds.length > 1) {
      notify('QRIS/VA hanya untuk satu kantin. Pesan per kantin atau pilih tunai.');
      return;
    }
    const created = await placeOrders(method);
    if (!created) return;
    const serverTotal = created.reduce((sum, order) => sum + Number(order.total || 0), 0);
    if (!DEMO_MODE && serverTotal !== cartTotal) {
      notify(`Harga diperbarui kantin. Total sekarang ${money(serverTotal)}.`);
    }
    openPaymentFlow(created, method);
    // Jangan hapus keranjang baru bila isinya berubah saat request berjalan.
    setCart((previous) => (cartSignatureOf(previous) === cartSignature ? {} : previous));
  };

  // Pesanan yang pembayarannya ditinggal bisa dibuka lagi dari detail pesanan.
  const resumePayment = (order) => {
    if (!canResumePayment(order)) return;
    openPaymentFlow([order], order.paymentMethod || 'QRIS');
  };

  const retryMidtransPayment = async () => {
    const orderId = paymentOrders[0];
    if (!orderId || midtransPayment) return;
    const flow = paymentFlowRef.current;
    try {
      const gateway = await startMidtransPayment({ orderId, method: paymentMethod, customerName: profileName.trim() || undefined });
      if (paymentFlowRef.current !== flow || pageRef.current !== 'payment') return;
      if (gateway?.configured && gateway.redirect_url) {
        setPaymentDemo(false);
        setPaymentUnavailable(false);
        setMidtransPayment({ orderId, orderCode: orders.find((order) => order.id === orderId)?.orderCode, redirectUrl: gateway.redirect_url });
      } else if (gateway?.configured === false) {
        if (DEMO_MODE) setPaymentDemo(true);
        else {
          setPaymentUnavailable(true);
          setPaymentExpiresAt(null);
        }
      }
    } catch {
      notify('Gagal menghubungi penyedia pembayaran. Coba lagi.');
    }
  };

  const completeDigitalPayment = () => {
    if (!paymentOrders.length) return;
    // Mode demo saja: saat gateway aktif, LUNAS hanya dari webhook Midtrans.
    if (!paymentDemo) {
      notify('Status pembayaran diperbarui otomatis oleh penyedia.');
      return;
    }
    paymentFlowRef.current += 1;
    const firstId = paymentOrders[0];
    const first = orders.find((order) => order.id === firstId);
    setOrders((previous) => previous.map((order) => paymentOrders.includes(order.id) ? { ...order, paymentStatus: 'LUNAS', pendingSync: true } : order));
    setMidtransPayment(null);
    setPaymentExpiresAt(null);
    setPaymentSeconds(600);
    setPaymentOrders([]);
    setPaymentTotal(0);
    navigate('orderDetail');
    openModal('paymentSuccess', { orderId: firstId, orderCode: first?.orderCode, demo: true });
  };

  const startCashOrder = async () => {
    const created = await placeOrders('TUNAI');
    if (!created) return;
    navigate('orderDetail');
    setCart((previous) => (cartSignatureOf(previous) === cartSignature ? {} : previous));
    openModal('cashCreated', { orderId: created[0].id, orderCode: created[0].orderCode });
  };

  const cancelDigitalPayment = () => {
    paymentFlowRef.current += 1;
    paymentExpiredForRef.current = null;
    setMidtransPayment(null);
    setPaymentDemo(false);
    setPaymentUnavailable(false);
    setPaymentExpiresAt(null);
    setPaymentSeconds(600);
    setPaymentOrders([]);
    setPaymentTotal(0);
    navigate('orders');
    notify('Pesanan tetap tersimpan. Pembayaran bisa dilanjutkan nanti.');
  };

  const leavePayment = () => {
    paymentFlowRef.current += 1;
    paymentExpiredForRef.current = null;
    setMidtransPayment(null);
    setPaymentDemo(false);
    setPaymentUnavailable(false);
    setPaymentExpiresAt(null);
    setPaymentSeconds(600);
    setPaymentOrders([]);
    setPaymentTotal(0);
    modalRef.current = null;
    setModal(null);
    navigate('orders');
  };

  const updateOrderStatus = (order, nextStatus) => {
    const now = Date.now();
    setOrder(order.id, {
      status: nextStatus,
      history: [...(order.history || []), { status: nextStatus, at: now }],
    });
  };

  const advanceOrder = (order) => {
    const nextStatus = order.status === 'DITERIMA' ? 'DIPROSES' : order.status === 'DIPROSES' ? 'SIAP' : null;
    if (!nextStatus) return;
    updateOrderStatus(order, nextStatus);
    notify(nextStatus === 'SIAP' ? 'Pesanan siap diambil!' : 'Status pesanan diperbarui.');
  };

  const markOrderCollected = (order) => {
    updateOrderStatus(order, 'SELESAI');
    const stallId = getOrderStallIds(order).find((id) => !ratings.some((rating) => rating.orderId === order.id && rating.stallId === id));
    if (stallId) {
      setRatingTarget({ orderId: order.id, stallId });
      setRatingStars(0);
      setRatingComment('');
      navigate('rating');
    } else {
      notify('Pesanan ditandai selesai. Terima kasih!');
      navigate('orders');
    }
  };

  const requestCancellation = (order) => {
    if (!DEMO_MODE) {
      closeModal();
      notify('Hubungi kantin langsung untuk membatalkan pesanan.');
      return;
    }
    const reason = cancelReason.startsWith('Lainnya') && cancelOtherText.trim() ? cancelOtherText.trim() : cancelReason;
    // eslint-disable-next-line react-hooks/purity -- dipanggil dari event handler, bukan saat render
    const now = Date.now();
    setOrder(order.id, {
      status: 'MENUNGGU_PERSETUJUAN',
      cancellationReason: reason,
      history: [...(order.history || []), { status: 'MENUNGGU_PERSETUJUAN', at: now }],
    });
    closeModal();
    notify('Permintaan pembatalan dicatat di perangkat (mode demo).');
  };

  const resolveCancellation = (order, accepted) => {
    if (!DEMO_MODE) {
      notify('Keputusan pembatalan dilakukan oleh kantin.');
      return;
    }
    const nextStatus = accepted ? 'DIBATALKAN' : 'DIPROSES';
    const now = Date.now();
    const previousHistory = order.history || [];
    setOrder(order.id, {
      status: nextStatus,
      paymentStatus: accepted && ['LUNAS', 'BELUM_LUNAS'].includes(order.paymentStatus) ? 'DIKEMBALIKAN' : order.paymentStatus,
      history: [...previousHistory, { status: nextStatus, at: now }],
    });
    openModal(accepted ? 'cancelApproved' : 'cancelRejected', { orderId: order.id, orderCode: order.orderCode });
  };

  const saveRating = async () => {
    if (!ratingTarget || ratingStars < 1) {
      notify('Pilih bintang dulu, ya.');
      return;
    }
    if (ratingSavingRef.current) return;
    ratingSavingRef.current = true;
    const entry = { ...ratingTarget, stars: ratingStars, comment: ratingComment.trim(), createdAt: Date.now() };
    const alreadySent = ratings.some((rating) => rating.orderId === entry.orderId && rating.stallId === entry.stallId);
    try {
      if (!alreadySent) await saveRatingRemote(entry);
    } catch {
      notify('Rating tersimpan di perangkat, belum terkirim ke kantin.');
    } finally {
      ratingSavingRef.current = false;
    }
    setRatings((previous) => [...previous.filter((rating) => !(rating.orderId === entry.orderId && rating.stallId === entry.stallId)), entry]);
    navigate('orders');
    openModal('ratingSent', { entry });
  };

  const acceptTable = () => {
    setSelectedTable(pendingTable);
    modalRef.current = null;
    setModal(null);
    notify(`Meja ${pendingTable} dipilih untuk pesananmu.`);
    const targetPage = returnPage === 'scan' ? 'checkout' : returnPage;
    if (page === 'scan' && pageStackRef.current[pageStackRef.current.length - 2] === targetPage && window.history.state?.sukantinModal) {
      try { window.history.go(-2); } catch { navigate(targetPage); }
    } else if (window.history.state?.sukantinModal) {
      navigate(targetPage);
    } else if (page === 'scan') {
      backTo(targetPage);
    }
  };

  const shareOrder = async (order) => {
    const receipt = getReceipt(order.id);
    const statusUrl = receipt?.code && receipt?.token
      ? buildStatusShareUrl(shareBaseUrl(), receipt.code, receipt.token)
      : null;
    const text = `Pesanan ${order.orderCode || order.id} · ${money(order.total)}${statusUrl ? `\nCek status: ${statusUrl}` : ''}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Pesanan SUKAntin', text });
        return;
      }
      await navigator.clipboard.writeText(text);
      notify('Nomor pesanan disalin.');
    } catch (error) {
      if (error?.name !== 'AbortError') notify(text);
    }
  };

  const openPaymentUrl = () => {
    const raw = midtransPayment?.redirectUrl;
    if (!raw) return;
    try {
      const url = new URL(raw);
      if (url.protocol !== 'https:') throw new Error('Protokol tidak didukung');
      // noopener/noreferrer mencegah halaman pembayaran mengakses window aplikasi.
      window.open(url.href, '_blank', 'noopener,noreferrer');
    } catch {
      notify('Tautan pembayaran tidak valid.');
    }
  };

  const openScan = (from = page) => {
    setReturnPage(from);
    setCameraInvalidMessage('');
    navigate('scan');
  };

  const handleInstall = async () => {
    if (!installPrompt) {
      openModal('installHelp');
      return;
    }
    try {
      await installPrompt.prompt();
      await installPrompt.userChoice;
    } catch { /* Installation can be offered again by the browser later. */ }
    setInstallPrompt(null);
  };

  const clearLocalData = async () => {
    resetEpochRef.current += 1;
    paymentFlowRef.current += 1;
    placingRef.current = false;
    setPlacing(false);
    setCart({}); setOrders([]); setFavorites([]); setRatings([]); setSelectedTable(null); setActiveOrderId(null);
    setPaymentOrders([]); setPaymentTotal(0); setMidtransPayment(null); setPaymentExpiresAt(null); setPaymentSeconds(600);
    setStatusResult(null); setStatusError(''); setStatusLookup({ code: '', token: '' }); setStatusOrigin('orders');
    setProfileDraft(''); setPaymentMethod('QRIS');
    checkoutKeyRef.current = null;
    storeCheckoutKey(null);
    clearReceipts();
    try { Object.values(STORAGE).forEach((key) => window.localStorage.removeItem(key)); } catch { /* State reset still works when storage is unavailable. */ }
    await resetSession();
    // Picu ulang langganan realtime dengan identitas anonim yang baru.
    setSessionEpoch((value) => value + 1);
    setProfileName(''); setNotificationsEnabled(true); modalRef.current = null; setModal(null); navigate('home');
    notify(DEMO_MODE ? 'Data demo SUKAntin sudah direset.' : 'Data lokal SUKAntin sudah direset.');
  };

  const filteredMenu = useMemo(() => {
    const query = menuQuery.trim().toLocaleLowerCase('id-ID');
    let items = menuItems.filter((item) => {
      const stall = getStall(item.stall);
      const matchesStall = stallFilter === 'all' || item.stall === stallFilter;
      const matchesType = categoryFilter === 'semua' || item.type === categoryFilter;
      const matchesQuery = !query || `${item.name} ${item.description} ${stall?.name} ${stall?.category}`.toLocaleLowerCase('id-ID').includes(query);
      return matchesStall && matchesType && matchesQuery && (!showAvailableOnly || item.available);
    });
    if (sortOrder === 'price-low') items = [...items].sort((a, b) => a.price - b.price);
    if (sortOrder === 'fast') items = [...items].sort((a, b) => a.prepMinutes - b.prepMinutes);
    if (sortOrder === 'popular') items = [...items].sort((a, b) => Number(Boolean(b.popular)) - Number(Boolean(a.popular)));
    return items;
  }, [menuQuery, stallFilter, categoryFilter, sortOrder, showAvailableOnly, catalogVersion]);

  const filteredSearch = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase('id-ID');
    if (!query) return [];
    return menuItems.filter((item) => {
      const stall = getStall(item.stall);
      const fullText = `${item.name} ${item.description} ${stall?.name} ${stall?.category}`.toLocaleLowerCase('id-ID');
      return fullText.includes(query) && (searchStall === 'all' || item.stall === searchStall);
    });
  }, [searchQuery, searchStall, catalogVersion]);

  const pageBack = () => {
    if (page === 'stall') backTo(stallOrigin);
    else if (page === 'search' || page === 'scan') backTo(returnPage);
    else if (page === 'cart') backTo('home');
    else if (page === 'checkout') backTo('cart');
    else if (page === 'payment') openModal('cancelPayment');
    else if (page === 'orderDetail') backTo(orderOrigin);
    else if (page === 'orderStatus') backTo(statusOrigin);
    else if (page === 'rating') backTo('orderDetail');
    else if (page === 'profile' || page === 'favorites') backTo('home');
    else backTo('home');
  };

  const openRatingFor = (order, stallId) => {
    setRatingTarget({ orderId: order.id, stallId });
    setRatingStars(0); setRatingComment('');
    navigate('rating');
  };

  const renderMenuCard = (item, compact = false) => (
    <MenuItemCard key={item.id} item={item} compact={compact} qty={cart[item.id] ? (typeof cart[item.id] === 'number' ? cart[item.id] : cart[item.id].qty) : 0} isFavorite={favorites.includes(item.id)} onOpen={openItemDetails} onFavorite={toggleFavorite} onMinus={(selected) => setLineQty(selected.id, (cart[selected.id]?.qty || (typeof cart[selected.id] === 'number' ? cart[selected.id] : 0)) - 1)} onAdd={(selected, direct) => direct ? addLine(selected, 1) : openItemDetails(selected)} />
  );

  const renderOrderSummary = (order, detailed = false) => {
    const lines = getOrderLines(order);
    const byStall = getOrderStallIds(order).map((stallId) => ({ stallId, lines: lines.filter((line) => line.item.stall === stallId) }));
    return byStall.map(({ stallId, lines: stallLines }) => (
      <section className="order-stall-group" key={stallId}>
        <div className="order-stall-heading"><Store size={15} /><b>{getStall(stallId)?.name || `Kantin ${stallId}`}</b><span>{stallLines.reduce((n, line) => n + line.qty, 0)} item</span></div>
        {stallLines.map((line, index) => (
          <div className="order-line" key={`${line.item.id}-${index}`}>
            <span className="order-line-emoji">{line.item.emoji}</span>
            <div className="order-line-title"><b>{line.qty}× {line.item.name}</b>{detailed && line.note && <small>Catatan: {line.note}</small>}</div>
            <strong>{money(line.item.price * line.qty)}</strong>
          </div>
        ))}
      </section>
    ));
  };

  const renderHome = () => {
    const activeOrder = orders.find((order) => !['SELESAI', 'DIBATALKAN'].includes(order.status));
    const popularItems = menuItems.filter((item) => item.popular && item.available).slice(0, 5);
    return (
      <div className="home-page">
        <div className="home-topline">
          <div className="brand-lockup"><span className="brand-mark"><House size={18} fill="currentColor" /></span><div className="brand-text"><b>SUK<span>Antin</span></b><small>Pesan enak, anti ribet</small></div></div>
          <button className="avatar-button" type="button" onClick={() => navigate('profile')} aria-label="Profil"><span>{initials(profileName)}</span></button>
        </div>
        <div className="welcome-row"><div><span className="eyebrow">KANTIN KAMPUS</span><h1>Hai{profileName ? `, ${profileName.split(' ')[0]}` : ''} 👋</h1><p>Lagi pengin makan apa hari ini?</p></div><div className="welcome-sticker"><Sparkles size={21} /></div></div>
        <button className="home-search" type="button" onClick={() => openSearch()}><Search size={19} /><span>Cari menu makanan...</span><span className="search-shortcut">⌕</span></button>
        <section className="hero-card">
          <div className="hero-copy"><span className="hero-kicker"><Sparkles size={12} /> PILIHAN HARI INI</span><h2>Hangat, pedas,<br />bikin semangat.</h2><p>Nasi Ayam Geprek · Kantin A</p><button className="hero-link" type="button" onClick={() => openItemDetails(getItem('A02'))}>Lihat menu <ArrowRight size={15} /></button></div>
          <FoodImage src="/images/hero-geprek.jpg" emoji="🍗" alt="Nasi ayam geprek" className="hero-image" />
          <span className="hero-badge"><Star size={12} fill="currentColor" /> Terlaris</span>
        </section>
        <div className="quick-actions">
          <button type="button" onClick={() => navigate('menu')}><span className="quick-icon peach"><Utensils size={19} /></span><b>Jelajah menu</b></button>
          <button type="button" onClick={() => openScan('home')}><span className="quick-icon lilac"><ScanLine size={19} /></span><b>Scan meja</b></button>
          <button type="button" onClick={() => navigate('favorites')}><span className="quick-icon blush"><Heart size={19} /></span><b>Favorit</b></button>
        </div>
        {activeOrder && <button className="active-order-banner" type="button" onClick={() => openOrder(activeOrder.id, 'home')}>
          <span className="active-order-icon"><PackageCheck size={21} /></span><span className="active-order-copy"><small>PESANAN AKTIF · {activeOrder.orderCode || activeOrder.id}</small><b>{getStatusInfo(activeOrder).label || 'Pesanan berjalan'}</b></span><ChevronRight size={18} />
        </button>}
        <section className="home-section">
          <SectionHeading title="Pilih kantin" subtitle="Empat tempat, banyak rasa." action="Lihat semua" onAction={() => navigate('menu')} />
          <div className="stall-grid">{stalls.map((stall) => <StallCard key={stall.id} stall={stall} rating={getRatingForStall(stall.id)} onClick={openStall} />)}</div>
        </section>
        <section className="home-section popular-section">
          <SectionHeading title="Sering dipesan" subtitle="Pilihan favorit anak kampus." action="Lihat menu" onAction={() => { setStallFilter('all'); navigate('menu'); }} />
          <div className="popular-list">{popularItems.map((item) => renderMenuCard(item, true))}</div>
        </section>
        <div className="home-footnote"><ShieldCheck size={14} /><span>{DEMO_MODE ? 'Mode demo: semua data tersimpan di perangkatmu.' : 'Keranjang tersimpan di perangkatmu; pesanan tersinkron ke kantin.'}</span></div>
      </div>
    );
  };

  const renderMenuPage = () => (
    <div className="standard-page">
      <PageHeader title="Jelajah menu" back={false} right={<button className="header-icon header-filter" type="button" onClick={() => setShowAvailableOnly((value) => !value)} aria-label="Tampilkan yang tersedia saja" aria-pressed={showAvailableOnly}><SlidersHorizontal size={19} /><i className={showAvailableOnly ? 'filter-dot on' : 'filter-dot'} /></button>} />
      <div className="page-intro"><p>Temukan yang enak dari kantin kampus.</p></div>
      <div className="inline-search"><Search size={18} /><input aria-label="Cari nama menu" placeholder="Cari nama menu..." value={menuQuery} onChange={(event) => setMenuQuery(event.target.value)} /><button type="button" onClick={() => setMenuQuery('')} aria-label="Hapus pencarian" className={menuQuery ? '' : 'is-hidden'}><X size={16} /></button></div>
      <div className="filter-block"><div className="filter-label"><b>Pilih kantin</b><span>{filteredMenu.length} menu</span></div><div className="filter-chips stall-chips"><button className={stallFilter === 'all' ? 'selected' : ''} type="button" onClick={() => setStallFilter('all')}>Semua</button>{stalls.map((stall) => <button key={stall.id} className={stallFilter === stall.id ? 'selected' : ''} type="button" onClick={() => setStallFilter(stall.id)}>Kantin {stall.id}</button>)}</div></div>
      <div className="filter-chips type-chips">{[['semua', 'Semua menu'], ['makanan', 'Makanan'], ['minuman', 'Minuman'], ['camilan', 'Camilan']].map(([id, label]) => <button key={id} className={categoryFilter === id ? 'selected-soft' : ''} type="button" onClick={() => setCategoryFilter(id)}>{label}</button>)}</div>
      <div className="sort-row"><span>{filteredMenu.length} pilihan tersedia</span><label htmlFor="sort-menu">Urutkan</label><select id="sort-menu" value={sortOrder} onChange={(event) => setSortOrder(event.target.value)}><option value="recommended">Rekomendasi</option><option value="popular">Terpopuler</option><option value="price-low">Harga terendah</option><option value="fast">Tercepat dibuat</option></select></div>
      {filteredMenu.length ? <div className="menu-list">{filteredMenu.map((item) => renderMenuCard(item))}</div> : <div className="empty-state small-empty"><div className="empty-icon"><Search size={23} /></div><h2>Belum ada menu yang cocok</h2><p>Coba ubah pencarian atau filter kantinnya, ya.</p><button className="button button-secondary" type="button" onClick={() => { setMenuQuery(''); setStallFilter('all'); setCategoryFilter('semua'); setShowAvailableOnly(false); }}>Atur ulang filter</button></div>}
    </div>
  );

  const renderStallPage = () => {
    const stall = getStall(selectedStall);
    const items = menuItems.filter((item) => item.stall === selectedStall);
    return (
      <div className="standard-page stall-page">
        <PageHeader title={stall?.name || 'Detail kantin'} onBack={pageBack} right={<button className="header-icon" type="button" onClick={() => openSearch(stall?.name || '')} aria-label="Cari menu"><Search size={19} /></button>} />
        <div className="stall-cover"><FoodImage src={stall?.image} emoji={stall?.emoji} alt={stall?.category} className="stall-cover-image" /><div className="stall-cover-overlay"><span className="stall-cover-tag">{stall?.category}</span><h2>{stall?.name}</h2><p>{stall?.tagline}</p></div><span className="open-label cover-open"><i /> Sedang buka</span></div>
        <div className="stall-info-strip"><span className="rating-label"><Star size={14} fill="currentColor" /> {getRatingForStall(selectedStall) || 'Belum ada rating'}</span><span><Clock3 size={14} /> {stall?.estimate} menit</span><span><Utensils size={14} /> Antrean {stall?.queue}</span></div>
        <section className="stall-menu-section"><SectionHeading title="Menu tersedia" subtitle={`${items.filter((item) => item.available).length} dari ${items.length} menu tersedia`} /><div className="menu-list">{items.map((item) => renderMenuCard(item))}</div></section>
      </div>
    );
  };

  const renderSearchPage = () => (
    <div className="standard-page search-page">
      <PageHeader title="Cari menu" onBack={pageBack} />
      <div className="inline-search search-page-input"><Search size={18} /><input autoFocus aria-label="Cari menu makanan" placeholder="Contoh: ayam, es teh, bakso" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} /><button type="button" onClick={() => setSearchQuery('')} aria-label="Hapus pencarian" className={searchQuery ? '' : 'is-hidden'}><X size={16} /></button></div>
      {!searchQuery.trim() ? <div className="search-suggestions"><div className="suggestion-heading"><h2>Lagi populer</h2><span><FlameIcon /></span></div><div className="suggestion-tags">{['ayam', 'es teh', 'bakso', 'gorengan'].map((term) => <button key={term} type="button" onClick={() => setSearchQuery(term)}><Search size={13} /> {term}</button>)}</div><div className="search-tip"><Sparkles size={16} /><span>Tips: coba cari nama menu atau kantin.</span></div></div> : <>
        <div className="search-results-heading"><div><h2>Hasil pencarian</h2><p>{filteredSearch.length} menu untuk “{searchQuery}”</p></div><select aria-label="Filter hasil menurut kantin" value={searchStall} onChange={(event) => setSearchStall(event.target.value)}><option value="all">Semua kantin</option>{stalls.map((stall) => <option value={stall.id} key={stall.id}>Kantin {stall.id}</option>)}</select></div>
        {filteredSearch.length ? <div className="menu-list">{filteredSearch.map((item) => renderMenuCard(item))}</div> : <div className="empty-state"><div className="empty-icon"><Search size={24} /></div><h2>Menu tidak ditemukan</h2><p>Belum ada menu “{searchQuery}”. Coba kata kunci lain, ya.</p><button className="button button-secondary" type="button" onClick={() => setSearchQuery('')}>Cari lagi</button></div>}
      </>}
    </div>
  );

  const renderCartPage = () => {
    const grouped = cartStallIds.map((stallId) => ({
      stall: getStall(stallId) || { id: stallId, name: `Kantin ${stallId}`, category: '', color: undefined },
      lines: cartLines.filter((line) => line.item.stall === stallId),
    }));
    return (
      <div className="standard-page cart-page">
        <PageHeader title="Keranjangmu" onBack={pageBack} right={cartCount > 0 ? <button className="header-text-action" type="button" onClick={() => openModal('clearCart')}>Kosongkan</button> : null} />
        {!cartCount ? <div className="empty-state cart-empty"><div className="empty-illustration"><ShoppingBag size={37} /><span>＋</span></div><span className="eyebrow">BELUM ADA PESANAN</span><h2>Keranjangmu masih kosong</h2><p>Menu favoritmu menunggu untuk dipilih.</p><button className="button button-primary" type="button" onClick={() => navigate('menu')}>Jelajahi menu <ArrowRight size={16} /></button><div className="cart-empty-tip"><Clock3 size={14} /> Pesan lebih awal, biar tak perlu antre.</div></div> : <>
          <div className="cart-summary-top"><span className="cart-count-dot">{cartCount}</span><p>{cartCount} item dari <b>{cartStallIds.length} kantin</b></p><button type="button" onClick={() => navigate('menu')}>Tambah menu <Plus size={14} /></button></div>
          {grouped.map(({ stall, lines }) => (
            <section className="cart-group" key={stall.id}>
              <div className="cart-group-head"><span className="cart-stall-icon" style={{ '--stall-color': stall.color }}><Store size={17} /></span><div><h2>{stall.name}</h2><p>{stall.category}</p></div><span className="cart-group-count">{lines.reduce((sum, line) => sum + line.qty, 0)} item</span></div>
              {lines.map(({ item, qty, note }) => (
                <div className="cart-line" key={item.id}>
                  <FoodImage src={item.image} emoji={item.emoji} alt={item.name} className="cart-line-image" />
                  <div className="cart-line-info"><b>{item.name}</b><span>{money(item.price)}</span><button className="note-link" type="button" onClick={() => { setEditingNote(note); openModal('editNote', { item }); }}>{note || '+ Tambah catatan'}</button></div>
                  <div className="stepper"><button type="button" onClick={() => setLineQty(item.id, qty - 1)} aria-label={`Kurangi ${item.name}`}><Minus size={14} /></button><span>{qty}</span><button type="button" onClick={() => setLineQty(item.id, qty + 1)} aria-label={`Tambah ${item.name}`}><Plus size={14} /></button></div>
                </div>
              ))}
              <div className="cart-subtotal"><span>Subtotal {stall.name}</span><b>{money(lines.reduce((sum, line) => sum + line.item.price * line.qty, 0))}</b></div>
            </section>
          ))}
          <div className="cart-payment-summary"><div><span>Subtotal</span><b>{money(cartTotal)}</b></div><div className="grand-total"><span>Total pembayaran</span><strong>{money(cartTotal)}</strong></div><p><ShieldCheck size={14} /> Tidak ada biaya tambahan.</p></div>
          {selectedTable && <div className="selected-table-pill"><MapPin size={16} /><span>Pesanan untuk <b>Meja {selectedTable}</b></span><button type="button" onClick={() => setSelectedTable(null)}>Hapus</button></div>}
          <button className="button button-primary button-full checkout-button" type="button" onClick={() => navigate('checkout')}>Lanjut ke pembayaran <span>{money(cartTotal)}</span><ArrowRight size={17} /></button>
        </>}
      </div>
    );
  };

  const renderCheckoutPage = () => (
    <div className="standard-page checkout-page">
      <PageHeader title="Pembayaran" onBack={pageBack} />
      {!cartCount ? <div className="empty-state"><div className="empty-icon"><ShoppingBag size={25} /></div><h2>Keranjang kosong</h2><p>Pilih menu dulu sebelum lanjut ke pembayaran.</p><button className="button button-primary" type="button" onClick={() => navigate('menu')}>Lihat menu</button></div> : <>
        <div className="checkout-progress"><span className="progress-done"><Check size={12} /></span><i /><span className="progress-current">2</span><i /><span>3</span><div><b>Keranjang</b><b>Pembayaran</b><span>Selesai</span></div></div>
        <div className="checkout-order-card"><div className="checkout-section-title"><div><h2>Ringkasan pesanan</h2><p>{cartStallIds.length} kantin · {cartCount} item</p></div><button type="button" onClick={() => navigate('cart')}>Ubah</button></div>{cartLines.map(({ item, qty }) => <div className="checkout-line" key={item.id}><span>{qty}× {item.name}</span><b>{money(item.price * qty)}</b></div>)}<div className="checkout-total"><span>Total pembayaran</span><strong>{money(cartTotal)}</strong></div></div>
        <div className="delivery-card"><div className="delivery-icon"><MapPin size={18} /></div><div><b>{selectedTable ? `Antar ke Meja ${selectedTable}` : 'Ambil di kantin'}</b><p>{selectedTable ? 'Meja sudah dipilih untuk seluruh pesanan.' : 'Scan QR meja agar pesanan diantar ke tempatmu.'}</p></div><button type="button" onClick={() => openScan('checkout')} aria-label="Scan QR meja"><ScanLine size={18} /></button></div>
        <div className="payment-method-section"><div className="checkout-section-title"><div><h2>Metode pembayaran</h2><p>Pilih cara bayar yang paling nyaman.</p></div></div>
          <div className="payment-options">{paymentMethods.map((method) => {
            const Icon = method.id === 'QRIS' ? QrCode : method.id === 'TRANSFER_VA' ? CreditCard : Banknote;
            return <button key={method.id} type="button" className={`payment-option ${paymentMethod === method.id ? 'selected' : ''}`} onClick={() => setPaymentMethod(method.id)} aria-pressed={paymentMethod === method.id}><span className="payment-option-icon"><Icon size={20} /></span><span className="payment-option-copy"><b>{method.title}</b><small>{method.subtitle}</small></span><span className="radio-check">{paymentMethod === method.id && <i />}</span></button>;
          })}</div>
        </div>
        {paymentMethod === 'TUNAI' && <div className="cash-info"><Banknote size={18} /><span>Tagihan tunai dicatat per kantin dan dikonfirmasi kasir saat kamu membayar.</span></div>}
        <div className="checkout-bottom-total"><span>Total yang dibayar</span><strong>{money(cartTotal)}</strong></div>
        {paymentMethod !== 'TUNAI' && cartStallIds.length > 1 && <div className="inline-notice notice-warning"><Info size={16} /> QRIS/VA hanya untuk satu kantin. Pilih tunai atau pesan per kantin.</div>}
        <button className="button button-primary button-full checkout-button" type="button" disabled={placing || (paymentMethod !== 'TUNAI' && cartStallIds.length > 1)} aria-busy={placing} onClick={paymentMethod === 'TUNAI' ? startCashOrder : proceedToPayment}>{placing ? 'Memproses pesanan...' : paymentMethod === 'TUNAI' ? 'Buat pesanan & bayar tunai' : 'Lanjutkan pembayaran'}<ArrowRight size={17} /></button>
        <p className="secure-note"><ShieldCheck size={14} /> {DEMO_MODE ? 'Mode demo: pesanan dan pembayaran tersimpan di perangkat ini.' : paymentMethod === 'TUNAI' ? 'Pembayaran tunai dikonfirmasi kasir kantin.' : 'Nominal pesanan dihitung ulang di server.'}</p>
      </>}
    </div>
  );

  const renderPaymentPage = () => {
    if (!paymentOrders.length && !midtransPayment) {
      return (
        <div className="standard-page">
          <PageHeader title="Pembayaran" onBack={pageBack} />
          <div className="empty-state"><div className="empty-icon"><ReceiptText size={24} /></div><h2>Tidak ada pembayaran aktif</h2><p>Buka pesananmu untuk melanjutkan pembayaran.</p><button className="button button-primary" type="button" onClick={() => navigate('orders')}>Lihat pesanan</button></div>
        </div>
      );
    }
    return (
      <div className="standard-page payment-page">
      <PageHeader title={paymentMethod === 'QRIS' ? 'Pembayaran QRIS' : 'Transfer Virtual Account'} onBack={pageBack} right={<span className="secure-mini"><ShieldCheck size={14} /> Aman</span>} />
      <div className="payment-amount-card"><span>Total yang harus dibayar</span><strong>{money(paymentTotal)}</strong><small>{midtransPayment ? `Pesanan ${midtransPayment.orderCode || midtransPayment.orderId} menunggu pembayaran.` : paymentUnavailable ? 'Pesanan sudah dibuat. Pembayaran digital belum tersedia.' : 'Pesanan sudah dibuat. Selesaikan pembayaran sebelum waktu habis.'}</small></div>
      {paymentExpiresAt && !paymentUnavailable && <div className="payment-deadline"><TimerIcon /><span>{paymentSeconds === 0 ? 'Kode pembayaran kedaluwarsa' : 'Batas waktu pembayaran'}</span><b className={paymentSeconds < 60 ? 'timer-warning' : ''}>{formatCountdown(paymentSeconds)}</b></div>}
      {midtransPayment ? <div className="qris-card"><div className="qris-card-heading"><span className="qris-mark">MIDTRANS</span><div><b>Halaman pembayaran Midtrans</b><small>QRIS atau Virtual Account diproses Midtrans</small></div></div><p className="demo-label"><Info size={14} /> Setelah membayar, kembali ke aplikasi. Status dicek otomatis tiap 3 detik.</p><button className="button button-primary button-full" type="button" onClick={openPaymentUrl}>Buka halaman pembayaran <ArrowRight size={16} /></button></div> : paymentUnavailable ? <div className="qris-card"><div className="qris-card-heading"><span className="qris-mark">!</span><div><b>Pembayaran digital belum tersedia</b><small>Gateway pembayaran belum dikonfigurasi</small></div></div><p className="demo-label"><Info size={14} /> Pesananmu sudah tersimpan. Hubungi kantin untuk menyelesaikan pembayaran.</p><button className="button button-secondary button-full" type="button" onClick={() => navigate('orders')}>Lihat pesanan</button></div> : paymentDemo ? (paymentMethod === 'QRIS' ? <div className="qris-card"><div className="qris-card-heading"><span className="qris-mark">QRIS</span><div><b>Scan untuk membayar</b><small>Buka e-wallet atau mobile banking</small></div></div><div className="qr-frame"><QRPreview /><span className="qr-demo-stamp">DEMO</span></div><p className="demo-label"><Info size={14} /> Kode ini hanya ilustrasi, bukan QR pembayaran asli.</p></div> : <div className="va-card"><span className="va-bank-mark">S</span><div className="va-bank-copy"><b>Bank SUKPay</b><small>Virtual Account SUKAntin</small></div><div className="va-divider" /><small>Nomor Virtual Account</small><div className="va-number"><strong>8808 1234 5678 0017</strong><button type="button" onClick={async () => { try { await navigator.clipboard.writeText('8808123456780017'); notify('Nomor VA disalin.'); } catch { notify('Nomor VA: 8808 1234 5678 0017'); } }} aria-label="Salin nomor VA"><Copy size={16} /></button></div><div className="va-owner">a.n. <b>SUKAntin</b></div></div>) : null}
      {paymentDemo && <div className="payment-instructions"><h2>Petunjuk pembayaran</h2>{(paymentMethod === 'QRIS' ? ['Buka aplikasi e-wallet atau mobile banking.', 'Pilih menu Scan QRIS dan arahkan ke kode.', 'Periksa nominal sebelum mengonfirmasi.'] : ['Buka mobile banking atau ATM pilihanmu.', 'Pilih Transfer Virtual Account.', 'Masukkan nomor VA dan periksa nominal.']).map((step, index) => <div className="instruction-row" key={step}><span>{index + 1}</span><p>{step}</p></div>)}</div>}
      {paymentDemo && <button className="button button-primary button-full payment-confirm" type="button" onClick={completeDigitalPayment}><Check size={17} /> Saya sudah bayar</button>}
      {paymentDemo && <><button className="demo-payment-link" type="button" onClick={() => openModal('paymentDemo')}>Mode demo: coba status pembayaran gagal / kedaluwarsa</button>
      <p className="secure-note"><ShieldCheck size={14} /> Pembayaran simulasi. Tidak ada uang yang ditagihkan.</p></>}
      {!midtransPayment && !paymentDemo && !paymentUnavailable && <div className="payment-waiting"><p className="demo-label"><Info size={14} /> Menunggu tautan pembayaran dari penyedia. Status akan diperbarui otomatis.</p><button className="button button-secondary button-full" type="button" onClick={retryMidtransPayment}>Muat ulang tautan pembayaran</button></div>}
      </div>
    );
  };

  const renderOrdersPage = () => {
    const activeOrders = orders.filter((order) => !['SELESAI', 'DIBATALKAN'].includes(order.status));
    const historyOrders = orders.filter((order) => ['SELESAI', 'DIBATALKAN'].includes(order.status));
    const shownOrders = orderTab === 'active' ? activeOrders : historyOrders;
    return (
      <div className="standard-page orders-page">
        <PageHeader title="Pesanan saya" back={false} right={<button className="header-icon" type="button" onClick={() => openModal('notifications')} aria-label="Notifikasi"><BellRing size={18} /></button>} />
        <div className="orders-welcome"><div><span className="eyebrow">SEMUA TERCATAT</span><h2>Pesananmu</h2><p>Pantau pesanan dan lihat riwayatmu.</p></div><div className="orders-welcome-icon"><ReceiptText size={24} /></div></div>
        <div className="segmented-tabs"><button type="button" aria-pressed={orderTab === 'active'} className={orderTab === 'active' ? 'selected' : ''} onClick={() => setOrderTab('active')}>Aktif <span>{activeOrders.length}</span></button><button type="button" aria-pressed={orderTab === 'history'} className={orderTab === 'history' ? 'selected' : ''} onClick={() => setOrderTab('history')}>Riwayat <span>{historyOrders.length}</span></button></div>
        <div style={{ padding: '0 18px 14px' }}><button className="button button-secondary button-full" type="button" onClick={() => openStatusCheck()}><ShieldCheck size={16} /> Cek status pakai kode pesanan</button></div>
        {shownOrders.length ? <div className="order-card-list">{shownOrders.map((order) => {
          const itemLines = getOrderLines(order);
          const status = getStatusInfo(order);
          return <button className="order-card" type="button" key={order.id} onClick={() => openOrder(order.id, 'orders')}>
            <div className="order-card-header"><span className="order-code"><span className="order-code-icon"><ReceiptText size={16} /></span><span><b>{order.orderCode || order.id}</b><small>{shortDate(order.createdAt)}</small></span></span><span className={`status-badge tone-${status.tone}`}>{status.label}</span></div>
            <div className="order-card-summary"><div className="order-thumb-stack">{itemLines.slice(0, 3).map((line, index) => <FoodImage key={`${line.item.id}-${index}`} src={line.item.image} emoji={line.item.emoji} alt={line.item.name} className="order-thumb" />)}</div><p>{itemLines.slice(0, 2).map((line) => line.item.name).join(', ')}{itemLines.length > 2 ? ` +${itemLines.length - 2} menu` : ''}</p></div>
            <div className="order-card-footer"><span>{getOrderStallIds(order).map((id) => `Kantin ${id}`).join(' · ')}</span><b>{money(order.total)}</b></div>
          </button>;
        })}</div> : <div className="empty-state orders-empty"><div className="empty-illustration receipt-empty"><ReceiptText size={34} /></div><h2>{orderTab === 'active' ? 'Belum ada pesanan aktif' : 'Riwayat masih kosong'}</h2><p>{orderTab === 'active' ? 'Pesanan yang kamu buat akan muncul di sini.' : 'Setelah pesanan selesai, riwayatnya tersimpan di sini.'}</p>{orderTab === 'active' && <button className="button button-primary" type="button" onClick={() => navigate('menu')}>Cari makanan <ArrowRight size={16} /></button>}</div>}
      </div>
    );
  };

  const renderOrderStatusPage = () => {
    const result = statusResult;
    const status = result ? getStatusInfo(result) : null;
    const lines = (Array.isArray(result?.lines) ? result.lines : []).map((line, index) => {
      const itemId = line?.itemId || line?.menu_id || line?.item_id || line?.id;
      const item = itemId ? getItem(itemId) : null;
      const qty = Number(line?.qty);
      return {
        key: `${itemId || 'baris'}-${index}`,
        name: (typeof line?.name === 'string' && line.name) || item?.name || 'Menu',
        emoji: item?.emoji || '🍽️',
        qty: Number.isFinite(qty) && qty > 0 ? qty : 1,
        note: typeof line?.note === 'string' ? line.note : '',
      };
    });
    const events = Array.isArray(result?.events) ? result.events : [];
    return (
      <div className="standard-page order-status-page">
        <PageHeader title="Cek status pesanan" onBack={pageBack} />
        <div className="page-intro"><p>Masukkan kode pesanan dan token dari struk. Tidak perlu akun.</p></div>
        <form onSubmit={(event) => { event.preventDefault(); if (!statusLoading) loadOrderStatus(statusLookup.code, statusLookup.token); }}>
          <label className="inline-search"><ReceiptText size={18} /><input aria-label="Kode pesanan" maxLength={64} placeholder="Kode pesanan, contoh SUKA-AB12C" autoCapitalize="characters" spellCheck={false} value={statusLookup.code} onChange={(event) => updateStatusLookup('code', event.target.value)} /></label>
          <label className="inline-search"><ShieldCheck size={18} /><input aria-label="Token pesanan" maxLength={64} placeholder="Token dari struk" spellCheck={false} value={statusLookup.token} onChange={(event) => updateStatusLookup('token', event.target.value)} /></label>
          <div style={{ padding: '0 20px' }}><button className="button button-primary button-full" type="submit" disabled={statusLoading} aria-busy={statusLoading}>{statusLoading ? 'Memuat...' : 'Cek status'}<Search size={16} /></button></div>
        </form>
        {statusError && <div className="inline-notice notice-warning" role="alert" style={{ margin: '14px 20px 0' }}><Info size={16} />{statusError}</div>}
        {result && status && <>
          <div className={`order-status-hero tone-${status.tone}`}><span className="status-hero-icon"><ReceiptText size={26} /></span><div><span className="eyebrow">{result.order_code || statusLookup.code}{result.created_at ? ` · ${shortDate(new Date(result.created_at).getTime())}` : ''}</span><h2>{status.label}</h2><p>{status.detail}</p></div></div>
          <section className="detail-order-card">
            <div className="detail-card-heading"><h2>Rincian pesanan</h2><span>{lines.reduce((sum, line) => sum + line.qty, 0)} item</span></div>
            {lines.map((line) => <div className="order-line" key={line.key}><span className="order-line-emoji">{line.emoji}</span><div className="order-line-title"><b>{line.qty}× {line.name}</b>{line.note && <small>Catatan: {line.note}</small>}</div></div>)}
            <div className="detail-total"><span>Total pembayaran</span><strong>{money(result.total)}</strong></div>
            <div className="detail-payment-meta"><span>{result.payment_method === 'TRANSFER_VA' ? 'Transfer VA' : result.payment_method || 'Pembayaran'}</span><span className={`payment-state ${result.payment_status === 'LUNAS' ? 'paid' : result.payment_status === 'DIKEMBALIKAN' ? 'refunded' : 'unpaid'}`}>{paymentStatusLabel(result.payment_status)}</span></div>
            {result.table_number ? <div className="detail-table"><MapPin size={15} /> Meja {result.table_number}</div> : null}
            {result.note ? <p className="body-muted">Catatan: {result.note}</p> : null}
            {result.cancellation_reason ? <p className="body-muted">Alasan pembatalan: {result.cancellation_reason}</p> : null}
          </section>
          {events.length > 0 && <section className="detail-order-card"><div className="detail-card-heading"><h2>Riwayat status</h2><span>{events.length} pembaruan</span></div>{events.map((event, index) => <div className="order-line" key={event.id || index}><span className="order-line-emoji"><Clock3 size={16} /></span><div className="order-line-title"><b>{statusActionLabel(event.action)}</b><small>{[typeof event.note === 'string' ? event.note : '', event.created_at ? shortDate(new Date(event.created_at).getTime()) : ''].filter(Boolean).join(' · ')}</small></div></div>)}</section>}
        </>}
      </div>
    );
  };

  const renderOrderDetailPage = () => {
    const order = detailOrder;
    if (!order) return <div className="standard-page"><PageHeader title="Detail pesanan" onBack={pageBack} /><div className="empty-state"><h2>Pesanan tidak ditemukan</h2><button className="button button-secondary" type="button" onClick={() => navigate('orders')}>Kembali</button></div></div>;
    const status = getStatusInfo(order);
    const stallIds = getOrderStallIds(order);
    const cashPaidCount = stallIds.filter((id) => order.paymentStatus === 'LUNAS' || order.cashPayments?.[id]).length;
    const isCash = order.paymentMethod === 'TUNAI';
    const canCancel = order.status === 'DITERIMA';
    const nextStatus = order.status === 'DITERIMA' ? 'DIPROSES' : order.status === 'DIPROSES' ? 'SIAP' : null;
    const allRated = stallIds.every((id) => ratings.some((rating) => rating.orderId === order.id && rating.stallId === id));
    return (
      <div className="standard-page order-detail-page">
        <PageHeader title="Detail pesanan" onBack={pageBack} right={<button className="header-icon" type="button" onClick={() => shareOrder(order)} aria-label="Bagikan pesanan"><Share2 size={17} /></button>} />
        <div className={`order-status-hero tone-${status.tone}`}><span className="status-hero-icon">{order.status === 'SELESAI' ? <CheckCircle2 size={27} /> : order.status === 'SIAP' ? <PackageCheck size={27} /> : order.status === 'DIBATALKAN' ? <X size={26} /> : <CookingPot size={26} />}</span><div><span className="eyebrow">{order.orderCode || order.id} · {shortDate(order.createdAt)}</span><h2>{status.label}</h2><p>{status.detail}</p></div></div>
        {order.status === 'MENUNGGU_PERSETUJUAN' && order.cancellationReason && <div className="cancellation-pending-card"><div className="pending-title"><TriangleAlert size={17} /><b>Permintaan pembatalan ditinjau</b></div><p>Alasan: {order.cancellationReason}</p>{DEMO_MODE ? <><span className="demo-hint">Mode demo · pilih hasil dari pihak kantin</span><div className="pending-actions"><button className="button button-secondary" type="button" onClick={() => resolveCancellation(order, false)}>Tolak pembatalan</button><button className="button button-danger" type="button" onClick={() => resolveCancellation(order, true)}>Setujui</button></div></> : <span className="demo-hint">Menunggu keputusan kantin</span>}</div>}
        {order.status !== 'DIBATALKAN' && <div className="status-timeline">{[
          { key: 'DITERIMA', title: 'Diterima', text: 'Pesanan masuk ke kantin' },
          { key: 'DIPROSES', title: 'Diproses', text: 'Sedang disiapkan' },
          { key: 'SIAP', title: 'Siap', text: 'Ambil pesanan di kantin' },
          { key: 'SELESAI', title: 'Selesai', text: 'Pesanan sudah diterima' },
        ].map((step, index) => {
          const activeIndex = order.status === 'MENUNGGU_PERSETUJUAN' ? 0 : status.step;
          const done = activeIndex > index || order.status === 'SELESAI';
          const current = activeIndex === index && order.status !== 'SELESAI';
          return <div className={`timeline-step ${done ? 'done' : ''} ${current ? 'current' : ''}`} key={step.key}><span className="timeline-dot">{done ? <Check size={12} /> : index + 1}</span><div><b>{step.title}</b><small>{step.text}</small></div>{index < 3 && <i className="timeline-connector" />}</div>;
        })}</div>}
        {order.status === 'DIBATALKAN' && <div className="cancelled-notice"><Info size={17} /><span>Pesanan dibatalkan.{order.paymentStatus === 'DIKEMBALIKAN' ? ' Pembayaran digital ditandai untuk pengembalian.' : ''}</span></div>}
        {isCash && order.status !== 'DIBATALKAN' && <section className="cash-payment-list"><div className="cash-payment-heading"><div><h2>Pembayaran tunai</h2><p>{cashPaidCount} dari {stallIds.length} kantin lunas</p></div><span className={`cash-status ${order.paymentStatus === 'LUNAS' ? 'paid' : ''}`}>{order.paymentStatus === 'LUNAS' ? 'Lunas' : 'Belum lunas'}</span></div>{stallIds.map((stallId) => {
          const paid = order.paymentStatus === 'LUNAS' || Boolean(order.cashPayments?.[stallId]);
          return <div className="cash-payment-row" key={stallId}><span className="cash-store-icon" style={{ '--stall-color': getStall(stallId)?.color }}><Store size={16} /></span><div><b>{getStall(stallId)?.name}</b><small>{paid ? 'Sudah dibayar di kasir' : 'Belum dibayar · konfirmasi di kasir'}</small></div>{paid ? <CheckCircle2 className="cash-check" size={19} /> : null}</div>;
        })}</section>}
        <section className="detail-order-card"><div className="detail-card-heading"><h2>Rincian pesanan</h2><span>{getOrderLines(order).reduce((sum, line) => sum + line.qty, 0)} item</span></div>{renderOrderSummary(order, true)}<div className="detail-total"><span>Total pembayaran</span><strong>{money(order.total)}</strong></div><div className="detail-payment-meta"><span>Kode pesanan</span><b>{order.orderCode || order.id}</b></div><div className="detail-payment-meta"><span>{order.paymentMethod === 'TRANSFER_VA' ? 'Transfer VA' : order.paymentMethod}</span><span className={`payment-state ${order.paymentStatus === 'LUNAS' ? 'paid' : order.paymentStatus === 'DIKEMBALIKAN' ? 'refunded' : 'unpaid'}`}>{paymentStatusLabel(order.paymentStatus)}</span></div>{order.table && <div className="detail-table"><MapPin size={15} /> Pengantaran ke Meja {order.table}</div>}</section>
        {DEMO_MODE && order.status !== 'SELESAI' && order.status !== 'DIBATALKAN' && order.status !== 'MENUNGGU_PERSETUJUAN' && <div className="order-demo-panel"><div><Sparkles size={15} /><b>Mode demo interaktif</b></div><p>Tekan untuk melihat perubahan status pesanan dari kantin.</p>{nextStatus ? <button className="button button-primary button-full" type="button" onClick={() => advanceOrder(order)}>Simulasikan: {orderStatusMeta[nextStatus].label} <ArrowRight size={16} /></button> : <button className="button button-primary button-full" type="button" onClick={() => markOrderCollected(order)}>Saya sudah mengambil pesanan <Check size={16} /></button>}</div>}
        {order.status === 'SELESAI' && <div className="rating-action-card"><span className="rating-action-icon"><Star size={19} /></span><div><b>{allRated ? 'Rating sudah dikirim' : 'Bagaimana pengalamanmu?'}</b><p>{allRated ? 'Terima kasih sudah memberi masukan.' : 'Bantu kantin jadi lebih baik dengan rating.'}</p></div>{!allRated && <button className="button button-secondary" type="button" onClick={() => openRatingFor(order, stallIds.find((id) => !ratings.some((rating) => rating.orderId === order.id && rating.stallId === id)))}>Beri rating</button>}</div>}
        {canResumePayment(order) && <button className="button button-primary button-full" type="button" onClick={() => resumePayment(order)}><CreditCard size={16} /> Lanjutkan pembayaran</button>}
        {canCancel ? (DEMO_MODE ? <button className="cancel-order-link" type="button" onClick={() => { setCancelReason('Salah menu / salah jumlah pesanan'); setCancelOtherText(''); openModal('cancelForm', { orderId: order.id }); }}>Ajukan pembatalan pesanan</button> : <button className="cancel-order-link" type="button" onClick={() => openModal('contactKantin', { orderId: order.id })}>Hubungi kantin untuk pembatalan</button>) : order.status !== 'DIBATALKAN' && order.status !== 'SELESAI' && order.status !== 'MENUNGGU_PERSETUJUAN' ? <button className="cancel-order-link" type="button" onClick={() => openModal('cancelNotAllowed')}>Pembatalan tidak tersedia setelah pesanan diproses</button> : null}
        <button className="cancel-order-link" type="button" onClick={() => openStatusCheck(order)}>Lihat struk & cek status pesanan</button>
        <button className="button button-secondary button-full back-to-orders" type="button" onClick={() => navigate('orders')}>Kembali ke pesanan</button>
      </div>
    );
  };

  const renderScanPage = () => (
    <div className="standard-page scan-page">
      <PageHeader title="Scan QR meja" onBack={pageBack} right={<button className="header-icon" type="button" onClick={() => openModal('scanHelp')} aria-label="Bantuan scan"><CircleHelp size={19} /></button>} />
      <div className="scan-intro"><span className="scan-page-icon"><ScanLine size={21} /></span><div><h2>Pesan langsung ke mejamu</h2><p>Scan QR di meja atau masukkan nomornya.</p></div></div>
      {cameraInvalidMessage && <div className="inline-notice notice-warning" role="alert"><Info size={16} />{cameraInvalidMessage}</div>}
      <ScannerView onDetected={(table) => { setPendingTable(table); setCameraInvalidMessage(''); openModal('tableConfirm', { table }); }} onInvalid={(message) => setCameraInvalidMessage(message)} />
      {selectedTable && <div className="current-table"><CheckCircle2 size={16} /> Meja {selectedTable} sudah dipilih <button type="button" onClick={() => setSelectedTable(null)}>Hapus</button></div>}
    </div>
  );

  const renderFavoritesPage = () => (
    <div className="standard-page favorites-page">
      <PageHeader title="Menu favorit" onBack={pageBack} right={<span className="favorite-page-count">{favoriteItems.length} menu</span>} />
      <div className="page-intro favorite-intro"><p>Yang kamu simpan, gampang ditemukan lagi.</p></div>
      {favoriteItems.length ? <div className="menu-list">{favoriteItems.map((item) => renderMenuCard(item))}</div> : <div className="empty-state"><div className="empty-icon heart-empty"><Heart size={23} /></div><h2>Belum ada menu favorit</h2><p>Ketuk ikon hati pada menu untuk menyimpannya di sini.</p><button className="button button-primary" type="button" onClick={() => navigate('menu')}>Jelajahi menu <ArrowRight size={16} /></button></div>}
    </div>
  );

  const renderRatingPage = () => {
    const stallId = ratingTarget?.stallId;
    const stall = getStall(stallId);
    const order = orders.find((entry) => entry.id === ratingTarget?.orderId);
    return (
      <div className="standard-page rating-page">
        <PageHeader title="Beri penilaian" onBack={pageBack} />
        <div className="rating-screen"><div className="rating-success-mark"><ThumbsUp size={27} /></div><span className="eyebrow">PESANAN SELESAI</span><h2>Gimana rasanya?</h2><p>Bagaimana pengalamanmu di <b>{stall?.name || 'kantin'}</b>?</p><div className="rating-order-ref">{order?.orderCode || order?.id || ''} · {stall?.category || ''}</div>
          <div className="star-picker" role="group" aria-label="Pilih rating dari satu sampai lima bintang">{[1, 2, 3, 4, 5].map((star) => <button key={star} type="button" className={ratingStars >= star ? 'selected' : ''} onClick={() => setRatingStars(star)} aria-label={`${star} bintang`} aria-pressed={ratingStars >= star}><Star size={34} fill={ratingStars >= star ? 'currentColor' : 'none'} /></button>)}</div><p className="rating-hint">{ratingStars === 0 ? 'Ketuk bintang untuk memberi rating' : ['', 'Kurang puas', 'Bisa lebih baik', 'Cukup memuaskan', 'Enak banget!', 'Sempurna!'][ratingStars]}</p>
          <label className="rating-comment-label" htmlFor="rating-comment">Ceritakan sedikit (opsional)</label><textarea id="rating-comment" maxLength="240" placeholder="Apa yang paling kamu suka?" value={ratingComment} onChange={(event) => setRatingComment(event.target.value)} /><span className="character-count">{ratingComment.length}/240</span>
          <button className="button button-primary button-full" type="button" onClick={saveRating} disabled={!ratingStars}>Kirim rating <ArrowRight size={16} /></button><button className="skip-rating" type="button" onClick={() => navigate('orders')}>Nanti saja</button>
        </div>
      </div>
    );
  };

  const renderProfilePage = () => (
    <div className="standard-page profile-page">
      <PageHeader title="Profil & pengaturan" onBack={pageBack} />
      <div className="profile-card"><div className="profile-avatar">{initials(profileDraft || profileName)}</div><div className="profile-copy"><span className="eyebrow">AKUN DI PERANGKAT INI</span><h2>{profileName || 'Teman kantin'}</h2><p>Perubahan tersimpan di HP ini.</p></div></div>
      <section className="profile-section"><div className="profile-section-title"><UserRound size={17} /><h3>Nama panggilan</h3></div><form className="profile-name-form" onSubmit={(event) => { event.preventDefault(); setProfileName(profileDraft.trim().slice(0, 32)); notify('Nama profil diperbarui.'); }}><input maxLength="32" aria-label="Nama panggilan" placeholder="Contoh: Rani" value={profileDraft} onChange={(event) => setProfileDraft(event.target.value)} /><button className="button button-primary" type="submit">Simpan</button></form></section>
      <section className="profile-section"><div className="profile-section-title"><SettingsIcon /><h3>Preferensi</h3></div><button className="settings-row" type="button" aria-pressed={notificationsEnabled} onClick={() => setNotificationsEnabled((value) => !value)}><span className="settings-row-icon"><BellRing size={17} /></span><span><b>Pengingat pesanan</b><small>{notificationsEnabled ? 'Aktif di perangkat ini' : 'Nonaktif'}</small></span><span className={`toggle-switch ${notificationsEnabled ? 'on' : ''}`}><i /></span></button><button className="settings-row" type="button" onClick={() => navigate('favorites')}><span className="settings-row-icon"><Heart size={17} /></span><span><b>Menu favorit</b><small>{favorites.length} menu tersimpan</small></span><ChevronRight size={17} /></button></section>
      <section className="profile-section install-section"><div className="profile-section-title"><Download size={17} /><h3>Aplikasi SUKAntin</h3></div>{IS_TAURI ? <p>Kamu memakai aplikasi Android SUKAntin. Menu, keranjang, dan pesanan tersimpan di perangkat ini.</p> : <><p>Pasang aplikasi agar lebih cepat dibuka dan tetap bisa melihat menu saat koneksi terbatas.</p><button className="button button-primary button-full" type="button" onClick={handleInstall}><Download size={16} /> Pasang di perangkat</button></>}<div className="offline-status"><span className={online ? 'online-dot' : 'offline-dot'} />{online ? 'Koneksi aktif' : 'Sedang offline'} · data lokal tetap tersedia</div></section>
      <button className="reset-data-button" type="button" onClick={() => openModal('resetData')}><LogOut size={16} /> {DEMO_MODE ? 'Reset data demo' : 'Reset data lokal'}</button>
      <div className="profile-footnote"><ShieldCheck size={15} /><span>{DEMO_MODE ? 'Mode demo: keranjang, profil, dan pesanan tersimpan di perangkat ini.' : 'Keranjang dan profil tersimpan di perangkat ini; pesanan tersinkron dengan kantin.'}<br />SUKAntin versi 0.1.0{DEMO_MODE ? ' · Aplikasi demo' : ''}<br />Foto stok: Pexels — Kelvin Agustinus & Gita Nu.</span></div>
    </div>
  );

  const renderPage = () => {
    if (page === 'home') return renderHome();
    if (page === 'menu') return renderMenuPage();
    if (page === 'stall') return renderStallPage();
    if (page === 'search') return renderSearchPage();
    if (page === 'cart') return renderCartPage();
    if (page === 'checkout') return renderCheckoutPage();
    if (page === 'payment') return renderPaymentPage();
    if (page === 'orders') return renderOrdersPage();
    if (page === 'orderStatus') return renderOrderStatusPage();
    if (page === 'orderDetail') return renderOrderDetailPage();
    if (page === 'scan') return renderScanPage();
    if (page === 'favorites') return renderFavoritesPage();
    if (page === 'rating') return renderRatingPage();
    if (page === 'profile') return renderProfilePage();
    return renderHome();
  };

  const renderModal = () => {
    if (!modal) return null;
    const item = modal.item;
    const modalOrder = modal.orderId ? orders.find((order) => order.id === modal.orderId) || null : detailOrder;
    const itemModal = modal.type === 'item';
    return (
      <Sheet key={modal.type} onClose={closeModal} label={itemModal ? `Detail ${item?.name}` : 'Konfirmasi SUKAntin'}>
        {modal.type === 'item' && item && <div className="item-detail-modal"><FoodImage src={item.image} emoji={item.emoji} alt={item.name} className="detail-food-image" /><span className="detail-stall-label" style={{ '--stall-color': getStall(item.stall)?.color }}>{getStall(item.stall)?.name} · {item.prepMinutes} mnt</span><h2>{item.name}</h2><p>{item.description}</p><strong className="detail-price">{money(item.price, true)}</strong><div className="detail-note-section"><label htmlFor="detail-note">Catatan untuk kantin <span>opsional</span></label><textarea id="detail-note" maxLength="120" placeholder="Contoh: sambal dipisah, tidak pedas" value={detailNote} onChange={(event) => setDetailNote(event.target.value)} /><div className="note-chips">{['Pedas', 'Tidak pedas', 'Sambal dipisah'].map((note) => <button key={note} className={detailNote === note ? 'selected' : ''} type="button" onClick={() => setDetailNote(detailNote === note ? '' : note)}>{note}</button>)}</div></div><div className="modal-add-bottom"><div className="stepper detail-stepper"><button type="button" onClick={() => setDetailQty((value) => Math.max(1, value - 1))} aria-label="Kurangi jumlah"><Minus size={15} /></button><span>{detailQty}</span><button type="button" disabled={detailQty >= MAX_LINE_QTY} onClick={() => setDetailQty((value) => Math.min(MAX_LINE_QTY, value + 1))} aria-label="Tambah jumlah"><Plus size={15} /></button></div><button className="button button-primary" type="button" onClick={() => { addLine(item, detailQty, detailNote.trim()); closeModal(); }}>Tambah · {money(item.price * detailQty)}</button></div></div>}
        {modal.type === 'editNote' && item && <div className="simple-modal"><div className="modal-icon-wrap peach"><Utensils size={22} /></div><span className="eyebrow">{getStall(item.stall)?.name}</span><h2>Catatan pesanan</h2><p>{item.name}</p><textarea autoFocus maxLength="120" aria-label="Catatan pesanan" placeholder="Contoh: sambal dipisah" value={editingNote} onChange={(event) => setEditingNote(event.target.value)} /><div className="modal-action-stack"><button className="button button-primary button-full" type="button" onClick={() => { setCart((previous) => ({ ...previous, [item.id]: { ...(typeof previous[item.id] === 'number' ? { qty: previous[item.id] } : previous[item.id]), note: editingNote.trim() } })); closeModal(); notify('Catatan disimpan.'); }}>Simpan catatan</button><button className="text-button" type="button" onClick={closeModal}>Kembali</button></div></div>}
        {modal.type === 'clearCart' && <div className="simple-modal"><div className="modal-icon-wrap warning"><Trash2 size={22} /></div><h2>Kosongkan keranjang?</h2><p>Semua {cartCount} item yang sudah kamu pilih akan dihapus.</p><div className="modal-action-stack"><button className="button button-danger button-full" type="button" onClick={() => { setCart({}); closeModal(); notify('Keranjang sudah dikosongkan.'); }}>Ya, kosongkan</button><button className="button button-secondary button-full" type="button" onClick={closeModal}>Jangan dulu</button></div></div>}
        {modal.type === 'cancelPayment' && <div className="simple-modal"><div className="modal-icon-wrap warning"><TriangleAlert size={22} /></div><h2>Batalkan pembayaran?</h2><p>Pesananmu sudah tersimpan. Kamu bisa melanjutkan pembayaran nanti dari halaman pesanan.</p><div className="modal-action-stack"><button className="button button-secondary button-full" type="button" onClick={closeModal}>Lanjutkan bayar</button><button className="text-button" type="button" onClick={() => { cancelDigitalPayment(); notify('Pembayaran dibatalkan.'); }}>Ya, kembali ke daftar pesanan</button></div></div>}
        {modal.type === 'paymentSuccess' && <div className="simple-modal success-modal"><div className="modal-icon-wrap success"><Check size={25} /></div><span className="eyebrow">{modal.demo ? 'SIMULASI PEMBAYARAN' : 'PEMBAYARAN TERVERIFIKASI'}</span><h2>Berhasil dibayar!</h2><p>Pesanan <b>{modal.orderCode || modal.orderId}</b> sudah diteruskan ke kantin.</p><button className="button button-primary button-full" type="button" onClick={closeModal}>Lihat status pesanan <ArrowRight size={16} /></button></div>}
        {modal.type === 'cashCreated' && <div className="simple-modal success-modal"><div className="modal-icon-wrap peach"><Banknote size={24} /></div><span className="eyebrow">PESANAN BERHASIL DIBUAT</span><h2>Bayar di kasir kantin</h2><p>Pesanan <b>{modal.orderCode || modal.orderId}</b> siap. Tunjukkan tagihan tunai di detail pesanan.</p><button className="button button-primary button-full" type="button" onClick={closeModal}>Lihat tagihan <ArrowRight size={16} /></button></div>}
        {modal.type === 'paymentFail' && <div className="simple-modal"><div className="modal-icon-wrap warning"><TriangleAlert size={23} /></div><span className="eyebrow">STATUS PEMBAYARAN</span><h2>Pembayaran belum berhasil</h2><p>Pesananmu tetap tersimpan. Coba lagi sebelum waktu habis.</p><div className="modal-action-stack"><button className="button button-primary button-full" type="button" onClick={closeModal}>Coba lagi</button><button className="text-button" type="button" onClick={() => openModal('cancelPayment')}>Batalkan pembayaran</button></div></div>}
        {modal.type === 'paymentExpired' && <div className="simple-modal"><div className="modal-icon-wrap warning"><Clock3 size={23} /></div><span className="eyebrow">BATAS WAKTU HABIS</span><h2>Kode pembayaran kedaluwarsa</h2><p>Waktu pembayaran sudah berakhir. Pesananmu tetap tersimpan dan bisa dibayar nanti.</p><div className="modal-action-stack"><button className="button button-primary button-full" type="button" onClick={leavePayment}>Lihat pesanan <ReceiptText size={15} /></button><button className="text-button" type="button" onClick={leavePayment}>Tutup</button></div></div>}
        {modal.type === 'paymentDemo' && <div className="simple-modal"><div className="modal-icon-wrap peach"><Sparkles size={22} /></div><span className="eyebrow">MODE DEMO</span><h2>Coba alur pembayaran</h2><p>Pilih hasil simulasi. Tidak ada pembayaran sungguhan.</p><div className="modal-action-stack"><button className="button button-primary button-full" type="button" onClick={completeDigitalPayment}><Check size={16} /> Pembayaran sukses</button><button className="button button-secondary button-full" type="button" onClick={() => openModal('paymentFail')}>Simulasikan gagal</button><button className="button button-secondary button-full" type="button" onClick={() => { setPaymentExpiresAt(Date.now() + 250); closeModal(); }}>Simulasikan kedaluwarsa</button></div></div>}
        {modal.type === 'tableConfirm' && <div className="simple-modal success-modal"><div className="modal-icon-wrap success"><MapPin size={23} /></div><span className="eyebrow">QR MEJA TERBACA</span><h2>Meja {modal.table} terdeteksi</h2><p>Pesananmu akan ditautkan ke Meja {modal.table}. Kamu masih bisa mengubahnya nanti.</p><div className="modal-action-stack"><button className="button button-primary button-full" type="button" onClick={acceptTable}>Pakai Meja {modal.table}</button><button className="text-button" type="button" onClick={closeModal}>Pilih nanti</button></div></div>}
        {modal.type === 'cancelForm' && <div className="simple-modal cancel-form"><div className="modal-icon-wrap warning"><TriangleAlert size={22} /></div><span className="eyebrow">PESANAN {modalOrder?.orderCode || modalOrder?.id || modal.orderId}</span><h2>Ajukan pembatalan?</h2><p>Mode demo: permintaan ini ditinjau di perangkat, belum dikirim ke kantin.</p><fieldset className="cancel-reasons"><legend>Pilih alasan pembatalan</legend>{['Salah menu / salah jumlah pesanan', 'Waktu tunggu pesanan terlalu lama', 'Lainnya (tulis alasan di bawah)'].map((reason) => <label key={reason} className={cancelReason === reason ? 'selected' : ''}><input type="radio" name="cancel-reason" value={reason} checked={cancelReason === reason} onChange={() => setCancelReason(reason)} /><span>{reason}</span></label>)}</fieldset>{cancelReason.startsWith('Lainnya') && <textarea maxLength="160" aria-label="Alasan pembatalan" placeholder="Tulis alasanmu..." value={cancelOtherText} onChange={(event) => setCancelOtherText(event.target.value)} />}<div className="modal-action-stack"><button className="button button-danger button-full" type="button" disabled={cancelReason.startsWith('Lainnya') && !cancelOtherText.trim()} onClick={() => modalOrder && requestCancellation(modalOrder)}>Kirim permintaan</button><button className="button button-secondary button-full" type="button" onClick={closeModal}>Kembali</button></div></div>}
        {modal.type === 'cancelApproved' && <div className="simple-modal success-modal"><div className="modal-icon-wrap success"><Check size={25} /></div><span className="eyebrow">SIMULASI KEPUTUSAN KANTIN</span><h2>Pembatalan disetujui</h2><p>Pesanan {modal.orderCode || modal.orderId} dibatalkan. Status pengembalian pembayaran, jika ada, tercatat di detail pesanan.</p><button className="button button-primary button-full" type="button" onClick={closeModal}>Mengerti</button></div>}
        {modal.type === 'cancelRejected' && <div className="simple-modal"><div className="modal-icon-wrap warning"><Info size={22} /></div><span className="eyebrow">SIMULASI KEPUTUSAN KANTIN</span><h2>Pesanan tetap diproses</h2><p>Permintaan pembatalan {modal.orderCode || modal.orderId} ditolak. Pesanan kembali ke status diproses.</p><button className="button button-primary button-full" type="button" onClick={closeModal}>Lihat pesanan</button></div>}
        {modal.type === 'cancelNotAllowed' && <div className="simple-modal"><div className="modal-icon-wrap warning"><Info size={22} /></div><h2>Pesanan sudah diproses</h2><p>Pesanan tidak bisa dibatalkan setelah kantin mulai menyiapkannya. Hubungi kantin jika kamu butuh bantuan.</p><button className="button button-primary button-full" type="button" onClick={closeModal}>Mengerti</button></div>}
        {modal.type === 'contactKantin' && <div className="simple-modal"><div className="modal-icon-wrap peach"><Store size={22} /></div><h2>Hubungi kantin</h2><p>Pembatalan diproses oleh kantin. Datangi kasir <b>{getStall(modalOrder?.stallId)?.name || 'kantin'}</b> dan sebutkan kode <b>{modalOrder?.orderCode || modal.orderId}</b>.</p><button className="button button-primary button-full" type="button" onClick={closeModal}>Mengerti</button></div>}
        {modal.type === 'ratingSent' && <div className="simple-modal success-modal"><div className="modal-icon-wrap success"><Star size={23} fill="currentColor" /></div><span className="eyebrow">TERIMA KASIH</span><h2>Rating terkirim!</h2><p>Masukanmu membantu {getStall(modal.entry?.stallId)?.name || 'kantin'} jadi lebih baik.</p><button className="button button-primary button-full" type="button" onClick={closeModal}>Selesai</button></div>}
        {modal.type === 'notifications' && <div className="simple-modal"><div className="modal-icon-wrap peach"><BellRing size={22} /></div><h2>{notificationsEnabled ? 'Pengingat pesanan aktif' : 'Pengingat pesanan nonaktif'}</h2><p>{notificationsEnabled ? 'Perubahan status pesanan tampil langsung di halaman pesanan. Pengingat latar belum tersedia di versi ini.' : 'Aktifkan pengingat dari Profil & pengaturan kapan saja.'}</p><button className="button button-primary button-full" type="button" onClick={closeModal}>Mengerti</button></div>}
        {modal.type === 'scanHelp' && <div className="simple-modal"><div className="modal-icon-wrap lilac"><ScanLine size={23} /></div><h2>Butuh bantuan scan?</h2><p>Izinkan akses kamera saat diminta. Kalau kamera tidak tersedia, ketik nomor meja (1–99) atau gunakan simulasi.</p><button className="button button-primary button-full" type="button" onClick={closeModal}>Siap</button></div>}
        {modal.type === 'installHelp' && <div className="simple-modal"><div className="modal-icon-wrap peach"><Download size={22} /></div><h2>Pasang SUKAntin</h2><p>Di Chrome Android, buka menu <b>⋮</b> lalu pilih <b>Tambahkan ke layar utama</b> atau <b>Instal aplikasi</b>.</p><button className="button button-primary button-full" type="button" onClick={closeModal}>Mengerti</button></div>}
        {modal.type === 'resetData' && <div className="simple-modal"><div className="modal-icon-wrap warning"><Trash2 size={22} /></div><h2>{DEMO_MODE ? 'Reset data demo?' : 'Reset data lokal?'}</h2><p>Keranjang, pesanan, favorit, dan rating di perangkat ini akan dihapus. Tindakan ini tidak bisa dibatalkan.</p><div className="modal-action-stack"><button className="button button-danger button-full" type="button" onClick={clearLocalData}>Reset semua data</button><button className="button button-secondary button-full" type="button" onClick={closeModal}>Jangan dulu</button></div></div>}
      </Sheet>
    );
  };

  const navVisible = !['payment', 'scan', 'rating'].includes(page);
  const quickCartVisible = cartCount > 0 && !['cart', 'checkout', 'payment', 'scan', 'rating', 'profile', 'orderDetail'].includes(page);
  return (
    <div className={`app-background ${IS_TAURI ? 'is-tauri' : ''}`}>
      <div className="app-shell" data-page={page}>
        <StatusBar />
        {!online && <div className="offline-banner" role="status"><WifiOff size={15} /><span>Kamu sedang offline. Data lokal tetap bisa dibuka.</span></div>}
        <main className="page-scroll" ref={scrollRef} key={page}>
          {renderPage()}
        </main>
        {navVisible && <BottomNavigation active={activeTab} count={cartCount} onNavigate={navigate} />}
        {quickCartVisible && <button className="quick-cart-bar" type="button" onClick={() => navigate('cart')}><span className="quick-cart-count">{cartCount}</span><span><b>Lihat keranjang</b><small>{cartStallIds.length} kantin · {money(cartTotal)}</small></span><ArrowRight size={19} /></button>}
        {toast && <div className={`toast ${!navVisible ? 'toast-high' : ''}`} role="status" key={toastId}><CheckCircle2 size={16} />{toast}</div>}
        {renderModal()}
      </div>
    </div>
  );
}

function Flamelike() { return <span className="popular-dot">✦</span>; }
function FlameIcon() { return <Flamelike />; }
function TimerIcon() { return <span className="timer-icon"><Clock3 size={17} /></span>; }
function SettingsIcon() { return <SlidersHorizontal size={17} />; }

const rootElement = document.getElementById('root');
if (rootElement) createRoot(rootElement).render(<App />);
