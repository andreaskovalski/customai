import { Express, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { COMMON_MESSAGES, WEB_MESSAGES } from '../../../config/prompts';
import { createLLMClient } from '../../../core/llmClient';
import { extractPdfText, recognizeImageText } from '../../../core/media';
import { TextStore } from '../../../core/textStore';
import { saveBufferToUploads } from '../../../core/uploads';
import { askLLM, askLLMFromFile, ContextStore, LLMClient } from '../services/chatService';

interface ApiRoutesDeps {
  app: Express;
  defaultPurpose: string;
  getScopeResources: (purpose?: string) => {
    purpose: string;
    scopeKey: string;
    contextStore: ContextStore;
    textStore: TextStore;
  };
  defaultEngine: string;
  maxTokens: number;
  timeout: number;
  contextWindow: number;
}

interface UploadBody {
  fileName?: string;
  mimeType?: string;
  contentBase64?: string;
  purpose?: string;
}

interface ChatBody {
  message?: string;
  textStoreId?: string;
  engine?: string;
  purpose?: string;
}

function getLowerExt(fileName: string): string {
  return path.extname(fileName || '').toLowerCase();
}

function isTextUpload(mimeType: string, fileName: string): boolean {
  const ext = getLowerExt(fileName);
  return mimeType.startsWith('text/') || ['.txt', '.md', '.csv', '.json', '.log'].includes(ext);
}

function isPdfUpload(mimeType: string, fileName: string): boolean {
  return mimeType === 'application/pdf' || getLowerExt(fileName) === '.pdf';
}

function isImageUpload(mimeType: string): boolean {
  return mimeType.startsWith('image/');
}

interface ModelOption {
  engine: string;
  model: string;
  label: string;
}

function hasValue(value: unknown): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

function getAvailableModelOptions(env: NodeJS.ProcessEnv = process.env): ModelOption[] {
  const options: ModelOption[] = [];

  if (hasValue(env.OPENAI_API_KEY)) {
    const model = env.OPENAI_MODEL || 'gpt-4o-mini';
    options.push({ engine: 'openai', model, label: `OpenAI-compatible: ${model}` });
  }

  if (hasValue(env.MISTRAL_API_KEY)) {
    const model = env.MISTRAL_MODEL || 'mistral-large-latest';
    options.push({ engine: 'mistral', model, label: `Mistral: ${model}` });
  }

  if (hasValue(env.ANTHROPIC_API_KEY)) {
    const model = env.ANTHROPIC_MODEL || 'claude-3-5-sonnet-latest';
    options.push({ engine: 'anthropic', model, label: `Anthropic: ${model}` });
  }

  return options;
}

function createClientForEngine(engine: string, maxTokens: number, timeout: number): LLMClient {
  return createLLMClient({ engine, maxTokens, timeout });
}

function resolvePurpose(req: Request, defaultPurpose: string): string {
  const bodyPurpose = typeof req.body?.purpose === 'string' ? req.body.purpose : '';
  const queryPurpose = typeof req.query?.purpose === 'string' ? req.query.purpose : '';
  const headerPurpose = String(req.header('x-customai-purpose') || '');
  const resolved = String(bodyPurpose || queryPurpose || headerPurpose || defaultPurpose).trim().toLowerCase();
  return resolved || defaultPurpose;
}

export function registerApiRoutes(deps: ApiRoutesDeps): void {
  const { app, defaultPurpose, getScopeResources, defaultEngine, maxTokens, timeout, contextWindow } = deps;

  app.get('/files/:textStoreId', (req: Request, res: Response) => {
    const textStoreId = String(req.params.textStoreId || '');
    const purpose = resolvePurpose(req, defaultPurpose);
    const { textStore, scopeKey } = getScopeResources(purpose);
    const entry = textStore.get(textStoreId);

    if (!entry) {
      return res.status(404).json({ error: 'File text not found' });
    }

    return res.json({
      id: entry.id,
      fileName: entry.fileName,
      source: entry.source,
      createdAt: entry.createdAt,
      purpose,
      scopeKey,
      chars: entry.text.length,
      text: entry.text
    });
  });

  app.post('/upload', async (req: Request, res: Response) => {
    const body = (req.body || {}) as UploadBody;
    const purpose = resolvePurpose(req, defaultPurpose);
    const { textStore, contextStore, scopeKey } = getScopeResources(purpose);
    const fileName = String(body.fileName || 'file.bin');
    const mimeType = String(body.mimeType || 'application/octet-stream').toLowerCase();
    const contentBase64 = String(body.contentBase64 || '');

    if (!contentBase64) {
      return res.status(400).json({ error: WEB_MESSAGES.UPLOAD_CONTENT_EMPTY });
    }

    let buffer: Buffer;
    try {
      buffer = Buffer.from(contentBase64, 'base64');
    } catch {
      return res.status(400).json({ error: WEB_MESSAGES.UPLOAD_CONTENT_INVALID });
    }

    if (!buffer.length) {
      return res.status(400).json({ error: WEB_MESSAGES.UPLOAD_CONTENT_INVALID });
    }

    try {
      const { uploadsDir, savedName, savedPath } = saveBufferToUploads(buffer, fileName, process.cwd());
      let extractedText = '';
      let source: 'pdf' | 'photo' | 'text' = 'text';

      if (isPdfUpload(mimeType, fileName)) {
        source = 'pdf';
        extractedText = await extractPdfText(buffer, { savedPath, uploadsDir, minLength: 100 });
      } else if (isImageUpload(mimeType)) {
        source = 'photo';
        extractedText = await recognizeImageText(savedPath, 'rus+eng+pol');
      } else if (isTextUpload(mimeType, fileName)) {
        source = 'text';
        extractedText = buffer.toString('utf-8');
      } else {
        return res.status(400).json({ error: WEB_MESSAGES.UPLOAD_FILE_UNSUPPORTED });
      }

      try {
        fs.writeFileSync(path.join(uploadsDir, `${savedName}.txt`), extractedText, 'utf-8');
      } catch {
        // Non-critical sidecar write.
      }

      const textStoreId = `${Date.now()}_${savedName}`;
      textStore.save({ id: textStoreId, fileName: savedName, text: extractedText, source });
      contextStore.appendLog({ role: 'user', message: `[web-file:${savedName}]`, file: savedName, textStoreId });

      return res.json({
        ok: true,
        purpose,
        scopeKey,
        textStoreId,
        fileName: savedName,
        chars: extractedText.length,
        preview: extractedText.slice(0, 300)
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : COMMON_MESSAGES.UNKNOWN_ERROR;
      console.error('upload error:', message);
      return res.status(502).json({ error: message });
    }
  });

  app.get('/models', (_req: Request, res: Response) => {
    const models = getAvailableModelOptions();
    res.json({ models, defaultEngine });
  });

  app.post('/chat', async (req: Request, res: Response) => {
    const body = (req.body || {}) as ChatBody;
    const purpose = resolvePurpose(req, defaultPurpose);
    const { contextStore, textStore, scopeKey } = getScopeResources(purpose);
    const userMessage = body.message ? String(body.message) : '';
    if (!userMessage) return res.status(400).json({ error: WEB_MESSAGES.CHAT_MESSAGE_EMPTY });
    const textStoreId = body.textStoreId ? String(body.textStoreId) : '';

    const availableModels = getAvailableModelOptions();
    const availableEngines = new Set(availableModels.map((m) => m.engine));
    const requestedEngine = body.engine ? String(body.engine).toLowerCase() : defaultEngine;
    const activeEngine = availableEngines.has(requestedEngine) ? requestedEngine : defaultEngine;

    if (!availableEngines.has(activeEngine)) {
      return res.status(400).json({ error: 'No available models. Configure API keys in .env.' });
    }

    try {
      const llmClient = createClientForEngine(activeEngine, maxTokens, timeout);
      const fileEntry = textStoreId ? textStore.get(textStoreId) : undefined;
      const answer = fileEntry
        ? await askLLMFromFile(userMessage, fileEntry.text, fileEntry.fileName, contextStore, llmClient, contextWindow)
        : await askLLM(userMessage, contextStore, llmClient, contextWindow);
      return res.json({ response: answer, engine: activeEngine, purpose, scopeKey });
    } catch (err) {
      const message = err instanceof Error ? err.message : COMMON_MESSAGES.UNKNOWN_ERROR;
      console.error('askLLM error:', message);
      return res.status(502).json({ error: message });
    }
  });

  app.get('/context', (_req: Request, res: Response) => {
    const purpose = resolvePurpose(_req, defaultPurpose);
    const { contextStore } = getScopeResources(purpose);
    try {
      res.setHeader('Content-Type', 'application/json');
      res.send(JSON.stringify(contextStore.getContext(), null, 2));
    } catch {
      res.status(500).json({ error: WEB_MESSAGES.CONTEXT_READ_FAILED });
    }
  });

  app.post('/clear', (req: Request, res: Response) => {
    const purpose = resolvePurpose(req, defaultPurpose);
    const { contextStore } = getScopeResources(purpose);
    try {
      contextStore.clearLogs();
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: WEB_MESSAGES.CONTEXT_CLEAR_FAILED });
    }
  });
}
