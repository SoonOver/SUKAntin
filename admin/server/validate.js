const STALL_ID = /^[A-Z0-9]{1,10}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const COLOR = /^#[0-9a-fA-F]{6}$/;

const fail = (code, status = 400) => { throw Object.assign(new Error(code), { code, status }); };

const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

const integer = (value, fallback, min, max) => {
  const number = Number(value);
  if (!Number.isInteger(number)) return fallback;
  return Math.min(max, Math.max(min, number));
};

export const validateStallInput = (input = {}, { create = false } = {}) => {
  const id = String(input.id || '').trim().toUpperCase();
  const name = text(input.name, 80);
  if (!STALL_ID.test(id) || !name) fail('KANTIN_TIDAK_VALID');
  const data = {
    name,
    category: text(input.category, 120),
    tagline: text(input.tagline, 160),
    hours: text(input.hours, 60),
    estimate: integer(input.estimate, 10, 1, 240),
    queue: integer(input.queue, 0, 0, 999),
    color: COLOR.test(String(input.color || '')) ? String(input.color) : '#D9470F',
    emoji: text(input.emoji, 8) || '🍽️',
    image: text(input.image, 300),
  };
  return create ? { id, ...data } : data;
};

export const validateNewAccount = (input = {}) => {
  const email = String(input.email || '').trim().toLowerCase();
  if (!EMAIL.test(email) || email.length > 254) fail('EMAIL_TIDAK_VALID');
  const password = typeof input.password === 'string' ? input.password : '';
  if (password.length < 8 || password.length > 72) fail('PASSWORD_TIDAK_VALID');
  const stallId = String(input.stallId || '').trim().toUpperCase();
  if (!STALL_ID.test(stallId)) fail('KANTIN_TIDAK_VALID');
  return { email, password, stallId, displayName: text(input.displayName, 80) };
};

export const assertStallAvailable = (profiles = [], stallId, exceptUserId = null) => {
  const taken = (Array.isArray(profiles) ? profiles : []).some(
    (profile) => profile.stall_id === stallId && profile.user_id !== exceptUserId,
  );
  if (taken) fail('KANTIN_SUDAH_PUNYA_PENJUAL');
};

export const validateRelink = (input = {}) => {
  const raw = input.stallId;
  const stallId = raw === null || raw === undefined || raw === '' ? null : String(raw).trim().toUpperCase();
  if (stallId !== null && !STALL_ID.test(stallId)) fail('KANTIN_TIDAK_VALID');
  return { stallId };
};

export const mapAdminApiError = (message) => {
  const value = String(message || '');
  if (/already (been )?registered|already exists|email.*exists/i.test(value)) return 'EMAIL_SUDAH_TERDAFTAR';
  return 'AKUN_GAGAL_DIBUAT';
};
