import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createClient } from '@supabase/supabase-js';
import { createApi } from './api.js';
import { createAuth } from './auth.js';
import { createStore } from './store.js';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });

const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 8787);
const auth = createAuth({ password: process.env.ADMIN_PASSWORD, secret: process.env.SESSION_SECRET });

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } },
);
const store = createStore({ supabase });

const app = express();
app.use(express.json({ limit: '100kb' }));
app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api', createApi({ store, auth }));

if (process.env.NODE_ENV === 'production') {
  app.use(express.static(fileURLToPath(new URL('../dist', import.meta.url))));
  app.use((req, res) => res.sendFile('index.html', { root: fileURLToPath(new URL('../dist', import.meta.url)) }));
} else {
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    server: { middlewareMode: true },
    appType: 'spa',
  });
  app.use(vite.middlewares);
}

app.listen(PORT, HOST, () => {
  console.log(`SUKAntin Admin di http://${HOST}:${PORT}`);
});
