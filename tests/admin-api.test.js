import express from 'express';
import request from 'supertest';
import { describe, expect, test, vi } from 'vitest';
import { createApi } from '../admin/server/api.js';
import { createAuth } from '../admin/server/auth.js';

const baseStore = {
  overview: async () => ({ kpis: {} }),
  canteens: async () => [],
  accounts: async () => [],
  orders: async () => [],
  orderDetail: async () => null,
};

const buildApp = (overrides = {}) => {
  const store = {
    ...baseStore,
    createStall: vi.fn(async (data) => data),
    updateStall: vi.fn(async (id, data) => ({ id, ...data })),
    createSellerAccount: vi.fn(async (data) => ({ userId: 'u9', email: data.email, stallId: data.stallId })),
    relinkSeller: vi.fn(async (userId, stallId) => ({ userId, stallId })),
    ...overrides,
  };
  const auth = createAuth({ password: 'pw', secret: 's' });
  const app = express().use(express.json()).use('/api', createApi({ store, auth }));
  return { app, store };
};

const loginCookie = async (app) => {
  const response = await request(app).post('/api/login').send({ password: 'pw' });
  return response.headers['set-cookie'][0].split(';')[0];
};

describe('auth API admin', () => {
  test('tanpa cookie ditolak', async () => {
    const { app } = buildApp();
    expect((await request(app).get('/api/admin/overview')).status).toBe(401);
  });

  test('password salah ditolak, benar diberi cookie', async () => {
    const { app } = buildApp();
    expect((await request(app).post('/api/login').send({ password: 'salah' })).status).toBe(401);
    const ok = await request(app).post('/api/login').send({ password: 'pw' });
    expect(ok.status).toBe(200);
    expect(ok.headers['set-cookie'][0]).toMatch(/sukantin_admin=/);
  });

  test('cookie hasil login membuka endpoint', async () => {
    const { app } = buildApp();
    const cookie = await loginCookie(app);
    expect((await request(app).get('/api/admin/overview').set('Cookie', cookie)).status).toBe(200);
  });

  test('sesi bisa dicek dengan cookie', async () => {
    const { app } = buildApp();
    expect((await request(app).get('/api/session')).status).toBe(401);
    const cookie = await loginCookie(app);
    expect((await request(app).get('/api/session').set('Cookie', cookie)).status).toBe(200);
  });
});

describe('endpoint tulis admin', () => {
  test('tanpa cookie ditolak', async () => {
    const { app } = buildApp();
    expect((await request(app).post('/api/admin/kantin').send({ id: 'E', name: 'Kantin E' })).status).toBe(401);
  });

  test('body tidak valid ditolak dengan kode', async () => {
    const { app } = buildApp();
    const cookie = await loginCookie(app);
    const response = await request(app).post('/api/admin/kantin').set('Cookie', cookie).send({ id: '', name: '' });
    expect(response.status).toBe(400);
    expect(response.body.error).toBe('KANTIN_TIDAK_VALID');
  });

  test('kantin valid disimpan lewat store', async () => {
    const { app, store } = buildApp();
    const cookie = await loginCookie(app);
    const response = await request(app).post('/api/admin/kantin').set('Cookie', cookie).send({ id: 'e', name: 'Kantin E' });
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ id: 'E', name: 'Kantin E' });
    expect(store.createStall).toHaveBeenCalledOnce();
  });

  test('akun tidak valid ditolak, akun valid dibuat', async () => {
    const { app, store } = buildApp();
    const cookie = await loginCookie(app);
    expect((await request(app).post('/api/admin/akun').set('Cookie', cookie).send({ email: 'x', password: '12345678', stallId: 'A' })).status).toBe(400);
    const ok = await request(app).post('/api/admin/akun').set('Cookie', cookie).send({ email: 'baru@sukantin.id', password: '12345678', stallId: 'A' });
    expect(ok.status).toBe(200);
    expect(store.createSellerAccount).toHaveBeenCalledOnce();
  });

  test('relink akun memakai id dari URL', async () => {
    const { app, store } = buildApp();
    const cookie = await loginCookie(app);
    const response = await request(app).patch('/api/admin/akun/u9').set('Cookie', cookie).send({ stallId: 'B' });
    expect(response.status).toBe(200);
    expect(store.relinkSeller).toHaveBeenCalledWith('u9', 'B');
  });
});
