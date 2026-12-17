import fs from 'fs';
import path from 'path';
import TelegramBot from 'node-telegram-bot-api';

import { createContextStore } from '../../core/contextStore';
import { createLLMClient } from '../../core/llmClient';
import { loadTelegramBotsConfig, TelegramBotRuntimeConfig } from './config';
import { createMessageHandler } from './messageHandler';
import { createTextStore, createMemoryStore, CachedFile, UserFileCache, LastMessageCache, UserLocationCache } from './types';

export interface StartedTelegramBot {
  id: string;
  purpose: string;
  scopeKey: string;
  bot: TelegramBot;
}

function ensureParentDir(filePath: string): void {
  const dir = path.dirname(path.resolve(process.cwd(), filePath));
  fs.mkdirSync(dir, { recursive: true });
}

export function startTelegramBotInstance(config: TelegramBotRuntimeConfig): StartedTelegramBot {
  ensureParentDir(config.contextFile);
  ensureParentDir(config.textStoreFile);
  ensureParentDir(config.memoryStoreFile);

  const contextStore = createContextStore({
    contextFile: config.contextFile,
    fallbackContext: {
      traits: { name: 'CustomAI', character: 'утилитарный инструмент', style: 'без лишних слов' },
      mission: config.purpose,
      logs: []
    }
  });

  const llmClient = createLLMClient({
    engine: config.llm.engine,
    maxTokens: config.llm.maxTokens,
    timeout: config.llm.timeout
  });

  const textStore = createTextStore(config.textStoreFile);
  const memoryStore = createMemoryStore(config.memoryStoreFile);

  const userFileCache: UserFileCache = {} as Record<string, CachedFile>;
  const lastMessageCache: LastMessageCache = {};
  const userLocationCache: UserLocationCache = {};

  const bot = new TelegramBot(config.token, { polling: true });

  const handler = createMessageHandler({
    bot,
    botId: config.id,
    purpose: config.purpose,
    scopeKey: config.scopeKey,
    contextStore,
    llmClient,
    textStore,
    memoryStore,
    userFileCache,
    lastMessageCache,
    userLocationCache,
    userRoles: config.userRoles,
    userPromptProfiles: config.userPromptProfiles,
    contextWindow: config.contextWindow,
    timeout: config.timeout,
    defaultSearchCountry: config.defaultSearchCountry,
    fileCacheTtlMs: config.fileCacheTtlMs
  });

  bot.on('message', handler);
  return {
    id: config.id,
    purpose: config.purpose,
    scopeKey: config.scopeKey,
    bot
  };
}

export function startTelegramBots(): StartedTelegramBot[] {
  const configs = loadTelegramBotsConfig();
  return configs.map((cfg) => startTelegramBotInstance(cfg));
}
