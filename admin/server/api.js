import express from 'express';
import { validateNewAccount, validateRelink, validateStallInput } from './validate.js';

const wrap = (handler) => async (req, res) => {
  try {
    await handler(req, res);
  } catch (error) {
    const status = Number.isInteger(error?.status) ? error.status : 500;
    const code = typeof error?.code === 'string' && error.code ? error.code : 'SERVER_ERROR';
    if (status >= 500) console.error('admin api:', error instanceof Error ? error.message : String(error));
    res.status(status).json({ error: code });
  }
};

export const createApi = ({ store, auth }) => {
  const router = express.Router();
  router.post('/login', auth.login);
  router.post('/logout', auth.logout);
  router.get('/session', auth.requireAuth, (req, res) => res.json({ data: { ok: true } }));

  router.use('/admin', auth.requireAuth);

  router.get('/admin/overview', wrap(async (req, res) => {
    res.json({ data: await store.overview() });
  }));
  router.get('/admin/kantin', wrap(async (req, res) => {
    res.json({ data: await store.canteens() });
  }));
  router.get('/admin/akun', wrap(async (req, res) => {
    res.json({ data: await store.accounts() });
  }));
  router.get('/admin/pesanan', wrap(async (req, res) => {
    res.json({ data: await store.orders(req.query) });
  }));
  router.get('/admin/pesanan/:id', wrap(async (req, res) => {
    const detail = await store.orderDetail(req.params.id);
    if (!detail) {
      res.status(404).json({ error: 'PESANAN_TIDAK_ADA' });
      return;
    }
    res.json({ data: detail });
  }));

  router.post('/admin/kantin', wrap(async (req, res) => {
    const data = validateStallInput(req.body, { create: true });
    res.json({ data: await store.createStall(data) });
  }));
  router.patch('/admin/kantin/:id', wrap(async (req, res) => {
    const data = validateStallInput(req.body);
    res.json({ data: await store.updateStall(String(req.params.id).toUpperCase(), data) });
  }));
  router.post('/admin/akun', wrap(async (req, res) => {
    const data = validateNewAccount(req.body);
    res.json({ data: await store.createSellerAccount(data) });
  }));
  router.patch('/admin/akun/:id', wrap(async (req, res) => {
    const { stallId } = validateRelink(req.body);
    res.json({ data: await store.relinkSeller(req.params.id, stallId) });
  }));

  return router;
};
