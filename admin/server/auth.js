import { createHmac, timingSafeEqual } from 'node:crypto';

const COOKIE_NAME = 'sukantin_admin';
const SESSION_MAX_AGE_SECONDS = 12 * 60 * 60;

const base64url = (value) => Buffer.from(String(value)).toString('base64url');

const equalBytes = (left, right) => {
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));
  return a.length === b.length && timingSafeEqual(a, b);
};

export const signSession = (expiresAt, secret) => {
  const payload = base64url(expiresAt);
  const signature = createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${signature}`;
};

export const verifySession = (token, secret, now = Date.now()) => {
  if (typeof token !== 'string') return false;
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return false;
  const expected = createHmac('sha256', secret).update(payload).digest('base64url');
  if (!equalBytes(signature, expected)) return false;
  const expiresAt = Number(Buffer.from(payload, 'base64url').toString());
  return Number.isFinite(expiresAt) && expiresAt > now;
};

export const createRateLimiter = ({ max = 5, windowMs = 60000 } = {}) => {
  const hits = new Map();
  return {
    check(key, now = Date.now()) {
      const entry = hits.get(key);
      if (!entry || now - entry.startedAt >= windowMs) {
        hits.set(key, { startedAt: now, count: 1 });
        return true;
      }
      if (entry.count >= max) return false;
      entry.count += 1;
      return true;
    },
  };
};

const readCookie = (header, name) => {
  if (!header) return undefined;
  for (const part of String(header).split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return undefined;
};

export const createAuth = ({ password, secret, maxAgeSeconds = SESSION_MAX_AGE_SECONDS } = {}) => {
  if (!password || !secret) throw new Error('ADMIN_AUTH_TIDAK_LENGKAP');
  const limiter = createRateLimiter({ max: 5, windowMs: 60000 });

  const passwordMatches = (given) => equalBytes(
    createHmac('sha256', secret).update(String(given)).digest(),
    createHmac('sha256', secret).update(password).digest(),
  );

  const requireAuth = (req, res, next) => {
    const token = readCookie(req.headers.cookie, COOKIE_NAME);
    if (!verifySession(token, secret, Date.now())) {
      res.status(401).json({ error: 'UNAUTHORIZED' });
      return;
    }
    next();
  };

  const login = (req, res) => {
    const now = Date.now();
    if (!limiter.check(req.ip || 'unknown', now)) {
      res.status(429).json({ error: 'TERLALU_BANYAK_PERCOBAAN' });
      return;
    }
    const given = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!passwordMatches(given)) {
      res.status(401).json({ error: 'UNAUTHORIZED' });
      return;
    }
    const expiresAt = now + maxAgeSeconds * 1000;
    const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
    res.setHeader(
      'Set-Cookie',
      `${COOKIE_NAME}=${signSession(expiresAt, secret)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAgeSeconds}${secure}`,
    );
    res.json({ data: { ok: true } });
  };

  const logout = (req, res) => {
    res.setHeader('Set-Cookie', `${COOKIE_NAME}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`);
    res.json({ data: { ok: true } });
  };

  return { login, logout, requireAuth };
};
