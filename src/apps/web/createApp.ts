import express, { Request, Response } from 'express';
import path from 'path';
import { createContextStore } from '../../core/contextStore';
import { createTextStore } from '../../core/textStore';
import { buildScopeKey, resolveScopedStorePaths } from '../../core/runtimeScope';
import { registerCommonMiddleware } from './middleware/common';
import { registerApiRoutes } from './routes/apiRoutes';
import { registerAdminRoutes } from './routes/adminRoutes';

function normalizePurpose(raw?: string): string {
  const value = String(raw || '').trim().toLowerCase();
  return value || 'assistant';
}

export function createWebApp() {
  const app = express();
  registerCommonMiddleware(app);

  const defaultPurpose = normalizePurpose(process.env.WEB_PURPOSE || process.env.TELEGRAM_BOT_PURPOSE || 'assistant');
  const scopedStores = new Map<string, {
    purpose: string;
    scopeKey: string;
    contextStore: ReturnType<typeof createContextStore>;
    textStore: ReturnType<typeof createTextStore>;
  }>();

  function getScopeResources(rawPurpose?: string) {
    const purpose = normalizePurpose(rawPurpose || defaultPurpose);
    const scopeKey = buildScopeKey('web', purpose);
    const existing = scopedStores.get(scopeKey);
    if (existing) return existing;

    const scoped = resolveScopedStorePaths(scopeKey);
    const created = {
      purpose,
      scopeKey,
      contextStore: createContextStore({
        contextFile: scoped.contextFile,
        fallbackContext: {
          traits: { name: 'CustomAI', character: 'дружелюбная, любознательная', style: 'помогает' },
          mission: purpose,
          logs: []
        }
      }),
      textStore: createTextStore(scoped.textStoreFile)
    };

    scopedStores.set(scopeKey, created);
    return created;
  }

  const defaultEngine = (process.env.LLM_ENGINE || 'mistral').toLowerCase();
  const maxTokens = Number(process.env.MAX_TOKENS || '3000');
  const timeout = Number(process.env.LLM_TIMEOUT_MS || '20000');
  const contextWindow = Number(process.env.CONTEXT_WINDOW || '8');

  registerApiRoutes({
    app,
    defaultPurpose,
    getScopeResources,
    defaultEngine,
    maxTokens,
    timeout,
    contextWindow
  });

  registerAdminRoutes(app);

  const angularDistDir = path.join(process.cwd(), 'ui-angular', 'dist', 'ui-angular', 'browser');
  const angularIndexPath = path.join(angularDistDir, 'index.html');
  const apiPrefixes = ['/models', '/chat', '/upload', '/files', '/context', '/clear', '/admin/'];

  // Serve Angular index for deep links (e.g. /admin), but keep API routes untouched.
  app.get('*', (req: Request, res: Response, next) => {
    if (req.method !== 'GET') return next();
    if (apiPrefixes.some((prefix) => req.path.startsWith(prefix))) return next();

    res.sendFile(angularIndexPath, (err) => {
      if (err) {
        res.status(503).send('Angular UI is not built. Run: npm run ui:build');
      }
    });
  });

  return app;
}
