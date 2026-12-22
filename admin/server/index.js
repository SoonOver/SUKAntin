import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createAuth } from './auth.js';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });

const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 8787);
const auth = createAuth({ password: process.env.ADMIN_PASSWORD, secret: process.env.SESSION_SECRET });

const app = express();
app.use(express.json({ limit: '100kb' }));
app.post('/api/login', auth.login);
app.post('/api/logout', auth.logout);
app.get('/api/health', (req, res) => res.json({ ok: true }));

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
