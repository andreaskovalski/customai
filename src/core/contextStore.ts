import fs from 'fs';
import { ContextLogEntry, MiraContext } from './types';

interface ContextStoreOptions {
  contextFile?: string;
  fallbackContext?: MiraContext;
}

const defaultFallbackContext: MiraContext = {
  traits: { name: 'CustomAI', character: 'утилитарный инструмент', style: 'без лишних слов' },
  mission: '',
  logs: []
};

export function createContextStore(options: ContextStoreOptions = {}) {
  const contextFile = options.contextFile || 'context.json';
  const fallbackContext = options.fallbackContext || defaultFallbackContext;

  let context: MiraContext;
  try {
    context = JSON.parse(fs.readFileSync(contextFile, 'utf-8')) as MiraContext;
  } catch {
    context = { ...fallbackContext, logs: Array.isArray(fallbackContext.logs) ? [...fallbackContext.logs] : [] };
  }

  function ensureLogs(): void {
    if (!Array.isArray(context.logs)) context.logs = [];
  }

  function getContext(): MiraContext {
    return context;
  }

  function save(): void {
    fs.writeFileSync(contextFile, JSON.stringify(context, null, 2));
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

