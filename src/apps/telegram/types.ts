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

export interface UserLocation {
  latitude: number;
  longitude: number;
  updatedAt: number;
}

export type UserLocationCache = Record<string, UserLocation>;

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
  userLocationCache: UserLocationCache;
  userRoles: Map<number, UserRole>;
  userPromptProfiles: Map<number, UserPromptProfile>;
  contextWindow: number;
  timeout: number;
  defaultSearchCountry: string;
  fileCacheTtlMs: number;
}

export type PromptVariant = 'default' | 'search' | 'fileTask';

export interface UserPromptProfile {
  context?: {
    mission?: string;
    traits?: {
      name?: string;
      character?: string;
      style?: string;
    };
    notes?: string;
  };
  systemPrompts?: {
    default?: string;
    search?: string;
    fileTask?: string;
  };
}

export { createTextStore, createMemoryStore };
