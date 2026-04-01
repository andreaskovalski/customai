import fs from 'fs';
import path from 'path';
import { ContextLogEntry, CustomAIContext } from './types';

interface ContextStoreOptions {
  contextFile?: string;
  fallbackContext?: CustomAIContext;
}

const defaultFallbackContext: CustomAIContext = {
  traits: { name: 'CustomAI', character: 'утилитарный инструмент', style: 'без лишних слов' },
  mission: '',
  logs: []
};

export function createContextStore(options: ContextStoreOptions = {}) {
  const contextFile = options.contextFile || 'context.json';
  const contextFilePath = path.resolve(process.cwd(), contextFile);
  const fallbackContext = options.fallbackContext || defaultFallbackContext;

  function ensureParentDir(): void {
    fs.mkdirSync(path.dirname(contextFilePath), { recursive: true });
  }

  let context: CustomAIContext;
  try {
    context = JSON.parse(fs.readFileSync(contextFilePath, 'utf-8')) as CustomAIContext;
  } catch {
    context = { ...fallbackContext, logs: Array.isArray(fallbackContext.logs) ? [...fallbackContext.logs] : [] };
  }

  function ensureLogs(): void {
    if (!Array.isArray(context.logs)) context.logs = [];
  }

  function getContext(): CustomAIContext {
    return context;
  }

  function save(): void {
    ensureParentDir();
    fs.writeFileSync(contextFilePath, JSON.stringify(context, null, 2));
  }

  function clearLogs(): void {
    ensureLogs();
    context.logs = [];
    save();
  }

  function appendLog(entry: ContextLogEntry): void {
    ensureLogs();
    context.logs.push({ ...entry, time: entry.time || Date.now() });
    save();
  }

  function appendConversation(userMessage: string, response: string, extra: Record<string, unknown> = {}): void {
    appendLog({ role: 'user', message: userMessage, response, ...extra });
  }

  return {
    getContext,
    save,
    clearLogs,
    appendLog,
    appendConversation
  };
}

