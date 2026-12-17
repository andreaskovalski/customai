import dotenv from 'dotenv';
import { createWebApp } from './apps/web/createApp';

dotenv.config({ override: true });

const port = Number(process.env.PORT || 3000);
const app = createWebApp();

// Bind to loopback by default; expose through a reverse proxy, or set HOST explicitly.
const host = process.env.HOST || '127.0.0.1';
if (host !== '127.0.0.1' && host !== 'localhost' && !process.env.ADMIN_TOKEN) {
  console.warn('WARNING: listening on a non-loopback host without ADMIN_TOKEN; remote API requests will be rejected.');
}

app.listen(port, host, () => {
  console.log(`CustomAI (TS) listening on http://${host}:${port}`);
});

