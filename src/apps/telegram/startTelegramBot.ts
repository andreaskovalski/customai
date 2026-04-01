import TelegramBot from 'node-telegram-bot-api';

import { createContextStore } from '../../core/contextStore';
import { createLLMClient } from '../../core/llmClient';
import { loadTelegramConfig } from './config';
import { createMessageHandler } from './messageHandler';
import { createTextStore, createMemoryStore, CachedFile, UserFileCache, LastMessageCache } from './types';

export function startTelegramBot(): TelegramBot {
  const config = loadTelegramConfig();

  const contextStore = createContextStore({
    contextFile: process.env.CONTEXT_FILE || 'context.json',
    fallbackContext: {
      traits: { name: 'CustomAI', character: 'утилитарный инструмент', style: 'без лишних слов' },
      mission: '',
      logs: []
    }
  });

  const llmClient = createLLMClient({
    engine: (process.env.LLM_ENGINE || 'mistral').toLowerCase(),
    maxTokens: parseInt(process.env.MAX_TOKENS || '500', 10),
    timeout: config.timeout
  });

  const textStore   = createTextStore(process.env.TEXT_STORE_FILE || 'textstore.json');
  const memoryStore = createMemoryStore(process.env.MEMORY_STORE_FILE || 'memorystore.json');

  const userFileCache: UserFileCache    = {} as Record<number, CachedFile>;
  const lastMessageCache: LastMessageCache = {};

  const bot = new TelegramBot(config.token, { polling: true });

  const handler = createMessageHandler({
    bot,
    contextStore,
    llmClient,
    textStore,
    memoryStore,
    userFileCache,
    lastMessageCache,
    allowedUsers: config.allowedUsers,
    contextWindow: config.contextWindow,
    timeout: config.timeout,
    defaultSearchCountry: config.defaultSearchCountry,
    fileCacheTtlMs: config.fileCacheTtlMs
  });

  bot.on('message', handler);
  return bot;
}
