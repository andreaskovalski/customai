import { Express, Request, Response } from 'express';
import { createLLMClient } from '../../../core/llmClient';
import { createOpenAICompatibleEmbedder } from '../../../core/rag/embedder';
import { createRagService, RagService } from '../../../core/rag/ragService';
import { createJsonRagStore } from '../../../core/rag/store';

interface RagRoutesDeps {
  app: Express;
  defaultEngine: string;
  maxTokens: number;
  timeout: number;
  /** Injectable for tests; defaults to env-configured embedder + JSON store. */
  service?: RagService;
}

const MAX_DOCUMENT_CHARS = 200_000;
const MAX_QUESTION_CHARS = 2_000;

function badRequest(res: Response, message: string): void {
  res.status(400).json({ error: message });
}

/**
 * RAG knowledge base endpoints, in the same style as /chat and /upload:
 * - POST /rag/documents  { source, text }   ingest (re-ingesting replaces)
 * - POST /rag/ask        { question, topK?, threshold? }
 * - GET  /rag/stats      chunk/source counts and the embedding model in use
 *
 * Auth and rate limiting come from registerSecurity (/rag/ is a protected
 * prefix, the two POSTs are in the expensive limiter).
 */
export function registerRagRoutes(deps: RagRoutesDeps): void {
  let service = deps.service;

  function getService(): RagService {
    if (!service) {
      const client = createLLMClient({
        engine: deps.defaultEngine,
        maxTokens: deps.maxTokens,
        timeout: deps.timeout
      });
      service = createRagService({
        embedder: createOpenAICompatibleEmbedder(),
        store: createJsonRagStore(process.env.RAG_STORE_FILE || '.runtime/rag-store.json'),
        llm: (messages) => client.callLLM(messages),
        topK: Number(process.env.RAG_TOP_K || 4),
        threshold: Number(process.env.RAG_THRESHOLD || 0.2)
      });
    }
    return service;
  }

  deps.app.post('/rag/documents', async (req: Request, res: Response) => {
    const source = typeof req.body?.source === 'string' ? req.body.source.trim() : '';
    const text = typeof req.body?.text === 'string' ? req.body.text : '';
    if (!source || source.length > 200) return badRequest(res, 'source is required (max 200 chars)');
    if (!text.trim()) return badRequest(res, 'text is required');
    if (text.length > MAX_DOCUMENT_CHARS) return badRequest(res, `text is too large (max ${MAX_DOCUMENT_CHARS} chars)`);

    try {
      const result = await getService().ingestDocument(source, text);
      res.json(result);
    } catch (err) {
      console.error('[RAG] ingest failed:', err);
      res.status(502).json({ error: 'Embedding request failed. Check EMBEDDING_* env vars.' });
    }
  });

  deps.app.post('/rag/ask', async (req: Request, res: Response) => {
    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    if (!question) return badRequest(res, 'question is required');
    if (question.length > MAX_QUESTION_CHARS) return badRequest(res, `question is too long (max ${MAX_QUESTION_CHARS} chars)`);

    const topK = Number(req.body?.topK);
    const threshold = Number(req.body?.threshold);

    try {
      const result = await getService().ask(question, {
        topK: Number.isFinite(topK) ? Math.min(10, Math.max(1, Math.floor(topK))) : undefined,
        threshold: Number.isFinite(threshold) ? Math.min(1, Math.max(-1, threshold)) : undefined
      });
      res.json(result);
    } catch (err) {
      console.error('[RAG] ask failed:', err);
      res.status(502).json({ error: 'RAG request failed. Check EMBEDDING_* env vars and the LLM engine.' });
    }
  });

  deps.app.get('/rag/stats', (_req: Request, res: Response) => {
    res.json(getService().stats());
  });
}
