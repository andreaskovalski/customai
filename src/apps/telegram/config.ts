import fs from 'fs';
import path from 'path';
import { buildScopeKey, resolveScopedStorePaths } from '../../core/runtimeScope';

export interface TelegramConfig {
  token: string;
  allowedUsers: number[];
  contextWindow: number;
  timeout: number;
  defaultSearchCountry: string;
  fileCacheTtlMs: number;
}

export interface TelegramBotLLMConfig {
  engine: string;
  maxTokens: number;
  timeout: number;
}

export interface TelegramBotRuntimeConfig extends TelegramConfig {
  id: string;
  purpose: string;
  scopeKey: string;
  contextFile: string;
  textStoreFile: string;
  memoryStoreFile: string;
  llm: TelegramBotLLMConfig;
}

interface TelegramBotFileEntry {
  id: string;
  purpose: string;
  token?: string;
  tokenEnv?: string;
  allowedUsers?: number[] | string;
  contextWindow?: number;
  timeout?: number;
  defaultSearchCountry?: string;
  fileCacheTtlMs?: number;
  storeNamespace?: string;
  llm?: {
    engine?: string;
    maxTokens?: number;
    timeout?: number;
  };
}

interface TelegramBotsFileConfig {
  bots: TelegramBotFileEntry[];
}

interface TelegramCommonDefaults {
  allowedUsers: number[];
  contextWindow: number;
  timeout: number;
  defaultSearchCountry: string;
  fileCacheTtlMs: number;
  llmEngine: string;
  maxTokens: number;
}

const BOTS_CONFIG_FILE = 'bots.config.json';

function parseAllowedUsers(input: number[] | string | undefined, fallback: number[]): number[] {
  if (Array.isArray(input)) {
    return input.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n > 0);
  }

  if (typeof input === 'string') {
    return input
      .split(',')
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => Number.isInteger(n) && n > 0);
  }

  return fallback;
}

function loadBotsFile(env: NodeJS.ProcessEnv): TelegramBotsFileConfig | null {
  const configPath = env.TELEGRAM_BOTS_CONFIG_FILE || BOTS_CONFIG_FILE;
  const absolute = path.resolve(process.cwd(), configPath);

  if (!fs.existsSync(absolute)) return null;
  const data = JSON.parse(fs.readFileSync(absolute, 'utf-8')) as TelegramBotsFileConfig;
  if (!Array.isArray(data.bots)) throw new Error('Invalid bots config: "bots" must be an array');
  return data;
}

function parseCommonDefaults(env: NodeJS.ProcessEnv): TelegramCommonDefaults {
  return {
    allowedUsers: (env.ALLOWED_USERS || '')
      .split(',')
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => Number.isInteger(n) && n > 0),
    contextWindow: parseInt(env.CONTEXT_WINDOW || '8', 10),
    timeout: parseInt(env.LLM_TIMEOUT_MS || '20000', 10),
    defaultSearchCountry: (env.DEFAULT_SEARCH_COUNTRY || 'PL').toUpperCase(),
    fileCacheTtlMs: parseInt(env.FILE_CACHE_TTL_MS || String(5 * 60 * 1000), 10),
    llmEngine: (env.LLM_ENGINE || 'mistral').toLowerCase(),
    maxTokens: parseInt(env.MAX_TOKENS || '500', 10)
  };
}

function parseSingleConfig(env: NodeJS.ProcessEnv): TelegramConfig {
  const defaults = parseCommonDefaults(env);
  const token = env.TELEGRAM_BOT_TOKEN || '';
  if (!token) throw new Error('TELEGRAM_BOT_TOKEN not set');

  return {
    token,
    allowedUsers: defaults.allowedUsers,
    contextWindow: defaults.contextWindow,
    timeout: defaults.timeout,
    defaultSearchCountry: defaults.defaultSearchCountry,
    fileCacheTtlMs: defaults.fileCacheTtlMs
  };
}

function validateBots(configs: TelegramBotRuntimeConfig[]): void {
  if (!configs.length) throw new Error('No Telegram bots configured');

  const ids = new Set<string>();
  for (const cfg of configs) {
    if (!cfg.id.trim()) throw new Error('Telegram bot id is required');
    if (!cfg.purpose.trim()) throw new Error(`Telegram bot ${cfg.id} has empty purpose`);
    if (!cfg.token.trim()) throw new Error(`Telegram bot ${cfg.id} has no token`);
    if (ids.has(cfg.id)) throw new Error(`Duplicate Telegram bot id: ${cfg.id}`);
    ids.add(cfg.id);
  }
}

export function loadTelegramConfig(env: NodeJS.ProcessEnv = process.env): TelegramConfig {
  return parseSingleConfig(env);
}

export function loadTelegramBotsConfig(env: NodeJS.ProcessEnv = process.env): TelegramBotRuntimeConfig[] {
  const defaults = parseCommonDefaults(env);
  const botsFile = loadBotsFile(env);

  // Backward-compatible mode for existing single-bot setup
  if (!botsFile || botsFile.bots.length === 0) {
    const fallbackId = env.TELEGRAM_BOT_ID || 'default';
    const fallbackPurpose = env.TELEGRAM_BOT_PURPOSE || 'assistant';
    const scopeKey = buildScopeKey(fallbackId, fallbackPurpose);
    const scoped = resolveScopedStorePaths(scopeKey);
    return [{
      id: fallbackId,
      purpose: fallbackPurpose,
      scopeKey,
      token: parseSingleConfig(env).token,
      allowedUsers: defaults.allowedUsers,
      contextWindow: defaults.contextWindow,
      timeout: defaults.timeout,
      defaultSearchCountry: defaults.defaultSearchCountry,
      fileCacheTtlMs: defaults.fileCacheTtlMs,
      contextFile: env.CONTEXT_FILE || scoped.contextFile,
      textStoreFile: env.TEXT_STORE_FILE || scoped.textStoreFile,
      memoryStoreFile: env.MEMORY_STORE_FILE || scoped.memoryStoreFile,
      llm: {
        engine: defaults.llmEngine,
        maxTokens: defaults.maxTokens,
        timeout: defaults.timeout
      }
    }];
  }

  const runtime = botsFile.bots.map((entry) => {
    const id = String(entry.id || '').trim();
    const purpose = String(entry.purpose || '').trim();
    const scopeKey = buildScopeKey(id, purpose);
    const token = String(entry.token || '').trim() || String(env[entry.tokenEnv || ''] || '').trim();
    const allowedUsers = parseAllowedUsers(entry.allowedUsers, defaults.allowedUsers);
    const timeout = Number.isInteger(entry.timeout) ? Number(entry.timeout) : defaults.timeout;
    const llmTimeout = Number.isInteger(entry.llm?.timeout) ? Number(entry.llm?.timeout) : timeout;
    const namespace = entry.storeNamespace ? String(entry.storeNamespace).trim() : scopeKey;
    const scoped = resolveScopedStorePaths(namespace);

    return {
      id,
      purpose,
      scopeKey,
      token,
      allowedUsers,
      contextWindow: Number.isInteger(entry.contextWindow) ? Number(entry.contextWindow) : defaults.contextWindow,
      timeout,
      defaultSearchCountry: (entry.defaultSearchCountry || defaults.defaultSearchCountry || 'PL').toUpperCase(),
      fileCacheTtlMs: Number.isInteger(entry.fileCacheTtlMs)
        ? Number(entry.fileCacheTtlMs)
        : defaults.fileCacheTtlMs,
      contextFile: scoped.contextFile,
      textStoreFile: scoped.textStoreFile,
      memoryStoreFile: scoped.memoryStoreFile,
      llm: {
        engine: String(entry.llm?.engine || defaults.llmEngine).toLowerCase(),
        maxTokens: Number.isInteger(entry.llm?.maxTokens)
          ? Number(entry.llm?.maxTokens)
          : defaults.maxTokens,
        timeout: llmTimeout
      }
    } as TelegramBotRuntimeConfig;
  });

  validateBots(runtime);
  return runtime;
}

