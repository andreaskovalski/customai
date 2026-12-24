import crypto from 'crypto';
import { Express, NextFunction, Request, Response } from 'express';
import { rateLimit } from 'express-rate-limit';

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

const PROTECTED_PREFIXES = ['/models', '/upload', '/files', '/context', '/clear', '/admin/', '/rag/'];

/** API surface: everything except the static UI and SPA deep links. */
export function isProtectedPath(method: string, path: string): boolean {
  if (PROTECTED_PREFIXES.some((p) => path.startsWith(p))) return true;
  return path === '/chat' && method !== 'GET' && method !== 'HEAD';
}

function safeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function extractToken(req: Request): string {
  const auth = String(req.header('authorization') || '');
  if (/^bearer /i.test(auth)) return auth.slice(7).trim();
  return String(req.header('x-admin-token') || '').trim();
}

/**
 * Token auth for the API.
 * - ADMIN_TOKEN set: every API request must carry it (Authorization: Bearer / X-Admin-Token).
 * - ADMIN_TOKEN unset: only direct loopback connections are served (local development);
 *   requests that came through a proxy (X-Forwarded-For) are refused.
 */
export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!isProtectedPath(req.method, req.path)) return next();
  if (req.method === 'OPTIONS') return next();

  const expected = (process.env.ADMIN_TOKEN || '').trim();
  if (expected) {
    const given = extractToken(req);
    if (given && safeEqual(given, expected)) return next();
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const direct = LOOPBACK.has(req.socket.remoteAddress || '') && !req.header('x-forwarded-for');
  if (direct) return next();
  res.status(401).json({ error: 'Unauthorized: set ADMIN_TOKEN to allow remote access' });
}

export function registerSecurity(app: Express): void {
  // Generic limiter for the whole API, tighter one for endpoints that spend money or CPU.
  const general = rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: true, legacyHeaders: false });
  const expensive = rateLimit({ windowMs: 60_000, limit: 20, standardHeaders: true, legacyHeaders: false });

  app.use(requireAuth);
  app.use((req, res, next) => (isProtectedPath(req.method, req.path) ? general(req, res, next) : next()));
  app.post(['/chat', '/upload', '/admin/llm/test', '/rag/documents', '/rag/ask'], expensive);
}
