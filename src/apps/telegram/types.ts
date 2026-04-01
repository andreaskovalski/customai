import TelegramBot from 'node-telegram-bot-api';
import { createContextStore } from '../../core/contextStore';
import { createLLMClient } from '../../core/llmClient';
import { createTextStore, TextStore } from '../../core/textStore';
import { createMemoryStore, MemoryStore, MemoryEntry } from '../../core/memoryStore';
import { UserRole } from './permissions';
export type { UserRole };

export interface CachedFile {
  fileName: string;
  textStoreId: string;
  timestamp: number;
}

/** Последний ответ бота — сохраняется для команды "Запомни!" */
export interface LastBotMessage {
  userMessage: string;
  botResponse: string;
  timestamp: number;
}

export type UserFileCache = Record<string, CachedFile>;
export type LastMessageCache = Record<string, LastBotMessage>;

export type ContextStore = ReturnType<typeof createContextStore>;
export type LLMClient = ReturnType<typeof createLLMClient>;
export type { TextStore, MemoryStore, MemoryEntry };

export interface MessageHandlerDeps {
  bot: TelegramBot;
  botId: string;
  purpose: string;
  scopeKey: string;
  contextStore: ContextStore;
  llmClient: LLMClient;
  textStore: TextStore;
  memoryStore: MemoryStore;
  userFileCache: UserFileCache;
  lastMessageCache: LastMessageCache;
  userRoles: Map<number, UserRole>;
  contextWindow: number;
  timeout: number;
  defaultSearchCountry: string;
  fileCacheTtlMs: number;
}

export { createTextStore, createMemoryStore };
