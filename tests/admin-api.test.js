import express from 'express';
import request from 'supertest';
import { describe, expect, test } from 'vitest';
import { createApi } from '../admin/server/api.js';
import { createAuth } from '../admin/server/auth.js';

const store = {
  overview: async () => ({ kpis: {} }),
  canteens: async () => [],
  accounts: async () => [],
  orders: async () => [],
  orderDetail: async () => null,
};
const auth = createAuth({ password: 'pw', secret: 's' });
const app = express().use(express.json()).use('/api', createApi({ store, auth }));

describe('auth API admin', () => {
  test('tanpa cookie ditolak', async () => {
    expect((await request(app).get('/api/admin/overview')).status).toBe(401);
  });

  test('password salah ditolak, benar diberi cookie', async () => {
    expect((await request(app).post('/api/login').send({ password: 'salah' })).status).toBe(401);
    const ok = await request(app).post('/api/login').send({ password: 'pw' });
    expect(ok.status).toBe(200);
    expect(ok.headers['set-cookie'][0]).toMatch(/sukantin_admin=/);
  });

  test('cookie hasil login membuka endpoint', async () => {
    const login = await request(app).post('/api/login').send({ password: 'pw' });
    const cookie = login.headers['set-cookie'][0].split(';')[0];
    expect((await request(app).get('/api/admin/overview').set('Cookie', cookie)).status).toBe(200);
  });
});
