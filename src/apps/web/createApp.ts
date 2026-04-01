import express from 'express';
import { createContextStore } from '../../core/contextStore';
import { createTextStore } from '../../core/textStore';
import { registerCommonMiddleware } from './middleware/common';
import { registerApiRoutes } from './routes/apiRoutes';

export function createWebApp() {
  const app = express();
  registerCommonMiddleware(app);

  const contextStore = createContextStore({
    contextFile: process.env.CONTEXT_FILE || 'context.json',
    fallbackContext: {
      traits: { name: 'CustomAI', character: 'дружелюбная, любознательная', style: 'помогает' },
      mission: '',
      logs: []
    }
  });

  const textStore = createTextStore(process.env.TEXT_STORE_FILE || 'textstore.json');

  const defaultEngine = (process.env.LLM_ENGINE || 'mistral').toLowerCase();
  const maxTokens = Number(process.env.MAX_TOKENS || '200');
  const timeout = Number(process.env.LLM_TIMEOUT_MS || '20000');
  const contextWindow = Number(process.env.CONTEXT_WINDOW || '8');

  registerApiRoutes({
    app,
    contextStore,
    textStore,
    defaultEngine,
    maxTokens,
    timeout,
    contextWindow
  });

  return app;
}
