import express from 'express';
import { createContextStore } from '../../core/contextStore';
import { createTextStore } from '../../core/textStore';
import { buildScopeKey, resolveScopedStorePaths } from '../../core/runtimeScope';
import { registerCommonMiddleware } from './middleware/common';
import { registerApiRoutes } from './routes/apiRoutes';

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
  const maxTokens = Number(process.env.MAX_TOKENS || '200');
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

  return app;
}
