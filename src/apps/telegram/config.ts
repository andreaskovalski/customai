import fs from 'fs';
import path from 'path';
import { buildScopeKey, resolveScopedStorePaths } from '../../core/runtimeScope';
import { UserRole } from './permissions';
import { UserPromptProfile } from './types';

export interface TelegramBotLLMConfig {
  engine: string;
  maxTokens: number;
  timeout: number;
}

export interface BotModule {
  key: string;
  enabled: boolean;
  config?: Record<string, unknown>;
}

export interface TelegramBotRuntimeConfig {
  token: string;
  userRoles: Map<number, UserRole>;
  userPromptProfiles: Map<number, UserPromptProfile>;
  contextWindow: number;
  timeout: number;
  defaultSearchCountry: string;
  fileCacheTtlMs: number;
  id: string;
  purpose: string;
  scopeKey: string;
  modules: BotModule[];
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
  users?: {
    id: number;
    role: string;
    alias?: string;
    context?: UserPromptProfile['context'];
    systemPrompts?: UserPromptProfile['systemPrompts'];
  }[];
  allowedUsers?: number[] | string;
  contextWindow?: number;
  timeout?: number;
  defaultSearchCountry?: string;
  fileCacheTtlMs?: number;
  storeNamespace?: string;
  modules?: BotModule[];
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

function loadBotsFile(env: NodeJS.ProcessEnv): TelegramBotsFileConfig {
  const configPath = env.TELEGRAM_BOTS_CONFIG_FILE || BOTS_CONFIG_FILE;
  const absolute = path.resolve(process.cwd(), configPath);

  if (!fs.existsSync(absolute)) {
    throw new Error(`Telegram bots config not found: ${configPath}`);
  }
  const raw = fs.readFileSync(absolute, 'utf-8').replace(/^\uFEFF/, '');
  const data = JSON.parse(raw) as TelegramBotsFileConfig;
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

function parseUserRoles(
  entry: TelegramBotFileEntry,
  defaults: TelegramCommonDefaults
): Map<number, UserRole> {
  const map = new Map<number, UserRole>();

  if (Array.isArray(entry.users) && entry.users.length > 0) {
    for (const u of entry.users) {
      const id = Number(u.id);
      const role: UserRole = u.role === 'superuser' ? 'superuser' : 'user';
      if (Number.isInteger(id) && id > 0) map.set(id, role);
    }
    return map;
  }

  // backward compat: allowedUsers → all treated as 'user' role
  const ids = parseAllowedUsers(entry.allowedUsers, defaults.allowedUsers);
  for (const id of ids) map.set(id, 'user');
  return map;
}

function parseUserPromptProfiles(entry: TelegramBotFileEntry): Map<number, UserPromptProfile> {
  const map = new Map<number, UserPromptProfile>();
  if (!Array.isArray(entry.users) || entry.users.length === 0) return map;

  for (const u of entry.users) {
    const id = Number(u.id);
    if (!Number.isInteger(id) || id <= 0) continue;

    const hasContext = Boolean(u.context);
    const hasPrompts = Boolean(u.systemPrompts);
    if (!hasContext && !hasPrompts) continue;

    map.set(id, {
      context: u.context,
      systemPrompts: u.systemPrompts
    });
  }

  return map;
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

export function loadTelegramBotsConfig(env: NodeJS.ProcessEnv = process.env): TelegramBotRuntimeConfig[] {
  const defaults = parseCommonDefaults(env);
  const botsFile = loadBotsFile(env);
  if (botsFile.bots.length === 0) throw new Error('No Telegram bots in config file');

  const runtime = botsFile.bots.map((entry) => {
    const id = String(entry.id || '').trim();
    const purpose = String(entry.purpose || '').trim();
    const scopeKey = buildScopeKey(id, purpose);
    const token = String(entry.token || '').trim() || String(env[entry.tokenEnv || ''] || '').trim();
    const userRoles = parseUserRoles(entry, defaults);
    const userPromptProfiles = parseUserPromptProfiles(entry);
    const timeout = Number.isInteger(entry.timeout) ? Number(entry.timeout) : defaults.timeout;
    const llmTimeout = Number.isInteger(entry.llm?.timeout) ? Number(entry.llm?.timeout) : timeout;
    const namespace = entry.storeNamespace ? String(entry.storeNamespace).trim() : scopeKey;
    const scoped = resolveScopedStorePaths(namespace);
    const modules = Array.isArray(entry.modules)
      ? entry.modules
          .map((module) => ({
            key: String(module?.key || '').trim(),
            enabled: Boolean(module?.enabled),
            config: module?.config && typeof module.config === 'object' ? module.config : undefined
          }))
          .filter((module) => module.key.length > 0)
      : [];

    return {
      id,
      purpose,
      scopeKey,
      modules,
      token,
      userRoles,
      userPromptProfiles,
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

