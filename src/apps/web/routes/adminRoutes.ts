import { Express, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createLLMClient, listProviders } from '../../../core/llmClient';
import { DEFAULT_ANTHROPIC_MODEL } from '../../../core/providers/anthropic';

const BOTS_CONFIG_FILE = path.resolve(process.cwd(), 'bots.config.json');

type UserRole = 'superuser' | 'user';

interface UserPromptProfile {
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

interface BotUserEntry extends UserPromptProfile {
  id: number;
  role: UserRole;
  alias?: string;
}

interface BotLLMConfig {
  engine: string;
  maxTokens: number;
  timeout: number;
}

interface BotModule {
  key: string;
  enabled: boolean;
  config?: Record<string, unknown>;
}

interface BotEntry {
  id: string;
  purpose: string;
  tokenEnv?: string;
  token?: string;
  users?: BotUserEntry[];
  allowedUsers?: number[];
  contextWindow?: number;
  timeout?: number;
  defaultSearchCountry?: string;
  modules?: BotModule[];
  llm?: BotLLMConfig;
}

interface BotsFileConfig {
  bots: BotEntry[];
}

function readConfig(): BotsFileConfig {
  if (!fs.existsSync(BOTS_CONFIG_FILE)) return { bots: [] };
  const raw = fs.readFileSync(BOTS_CONFIG_FILE, 'utf-8').replace(/^\uFEFF/, '');
  return JSON.parse(raw) as BotsFileConfig;
}

function writeConfig(cfg: BotsFileConfig): void {
  fs.writeFileSync(BOTS_CONFIG_FILE, JSON.stringify(cfg, null, 2), 'utf-8');
}

function normalizeBotUsers(entry: BotEntry): BotUserEntry[] {
  if (Array.isArray(entry.users) && entry.users.length > 0) {
    return entry.users.map((u) => ({
      id: Number(u.id),
      role: u.role === 'superuser' ? 'superuser' : 'user',
      alias: u.alias ? String(u.alias) : undefined,
      context: u.context,
      systemPrompts: u.systemPrompts
    }));
  }
  if (Array.isArray(entry.allowedUsers)) {
    return entry.allowedUsers.map((id) => ({ id: Number(id), role: 'user' as UserRole }));
  }
  return [];
}

function extractPrompt(user?: BotUserEntry): string {
  return String(user?.systemPrompts?.default || '').trim();
}

function normalizePrompt(value: unknown): string {
  return String(value || '').trim();
}

function normalizeModules(value: unknown): BotModule[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => ({
      key: String((item as BotModule)?.key || '').trim(),
      enabled: Boolean((item as BotModule)?.enabled),
      config: (item as BotModule)?.config && typeof (item as BotModule).config === 'object'
        ? (item as BotModule).config
        : undefined
    }))
    .filter((item) => item.key.length > 0);
}

function applyDefaultPrompt(user: BotUserEntry, prompt: string): void {
  if (!prompt) {
    if (user.systemPrompts) {
      delete user.systemPrompts.default;
      if (!user.systemPrompts.search && !user.systemPrompts.fileTask) {
        delete user.systemPrompts;
      }
    }
    return;
  }

  user.systemPrompts = {
    ...(user.systemPrompts || {}),
    default: prompt
  };
}

function mergeUsersWithExisting(nextUsers: BotUserEntry[], existingUsers: BotUserEntry[]): BotUserEntry[] {
  const existingMap = new Map<number, BotUserEntry>();
  for (const u of existingUsers) existingMap.set(Number(u.id), u);

  return nextUsers.map((u) => {
    const id = Number(u.id);
    const current = existingMap.get(id);
    const prompt = normalizePrompt((u as BotUserEntry & { prompt?: string }).prompt ?? extractPrompt(u));

    const merged: BotUserEntry = {
      ...(current || {}),
      ...u,
      id,
      role: u.role === 'superuser' ? 'superuser' : 'user',
      alias: u.alias || current?.alias,
      context: u.context ?? current?.context,
      systemPrompts: u.systemPrompts ?? current?.systemPrompts
    };

    applyDefaultPrompt(merged, prompt);
    return merged;
  });
}

export function registerAdminRoutes(app: Express): void {
  // GET /admin/config — full config with normalized users
  app.get('/admin/config', (_req: Request, res: Response) => {
    const cfg = readConfig();
    const bots = cfg.bots.map((b) => ({
      id: b.id,
      purpose: b.purpose,
      tokenEnv: b.tokenEnv,
      contextWindow: b.contextWindow ?? 8,
      timeout: b.timeout ?? 20000,
      defaultSearchCountry: b.defaultSearchCountry ?? 'PL',
      modules: normalizeModules(b.modules),
      llm: b.llm ?? { engine: 'mistral', maxTokens: 500, timeout: 20000 },
      users: normalizeBotUsers(b).map((u) => ({
        id: u.id,
        role: u.role,
        alias: u.alias,
        prompt: extractPrompt(u)
      }))
    }));
    return res.json({ bots });
  });

  // PUT /admin/config — replace full config
  app.put('/admin/config', (req: Request, res: Response) => {
    const body = req.body as Partial<BotsFileConfig>;
    if (!Array.isArray(body.bots)) {
      return res.status(400).json({ error: 'bots must be an array' });
    }
    const cfg = readConfig();
    const filtered: BotEntry[] = body.bots.map((b) => {
      const entry: BotEntry = {
        id: String(b.id || '').trim(),
        purpose: String(b.purpose || 'assistant').trim(),
        contextWindow: Number.isInteger(Number(b.contextWindow)) ? Number(b.contextWindow) : 8,
        timeout: Number.isInteger(Number(b.timeout)) ? Number(b.timeout) : 20000,
        defaultSearchCountry: String(b.defaultSearchCountry || 'PL').toUpperCase(),
        modules: normalizeModules(b.modules),
        llm: {
          engine: String(b.llm?.engine || 'mistral'),
          maxTokens: Number.isInteger(Number(b.llm?.maxTokens)) ? Number(b.llm?.maxTokens) : 500,
          timeout: Number.isInteger(Number(b.llm?.timeout)) ? Number(b.llm?.timeout) : 20000
        },
        users: Array.isArray(b.users)
          ? mergeUsersWithExisting(
            b.users.map((u) => ({
              id: Number(u.id),
              role: (u.role === 'superuser' ? 'superuser' : 'user') as UserRole,
              alias: (u as BotUserEntry).alias ? String((u as BotUserEntry).alias) : undefined,
              prompt: normalizePrompt((u as BotUserEntry & { prompt?: string }).prompt)
            })) as BotUserEntry[],
            normalizeBotUsers(cfg.bots.find((x: BotEntry) => x.id === String(b.id || '').trim()) || { id: '', purpose: '' })
          )
          : []
      };
      if (b.tokenEnv) entry.tokenEnv = String(b.tokenEnv).trim();
      if (b.token) entry.token = String(b.token).trim();
      return entry;
    });
    writeConfig({ bots: filtered });
    return res.json({ ok: true, bots: filtered });
  });

  // POST /admin/bots — add or update a bot
  app.post('/admin/bots', (req: Request, res: Response) => {
    const body = req.body as Partial<BotEntry>;
    const id = String(body.id || '').trim();
    if (!id) return res.status(400).json({ error: 'bot id is required' });

    const cfg = readConfig();
    const existing = cfg.bots.findIndex((b) => b.id === id);
    const existingUsers = existing >= 0 ? normalizeBotUsers(cfg.bots[existing]) : [];
    const entry: BotEntry = {
      id,
      purpose: String(body.purpose || 'assistant').trim(),
      contextWindow: Number.isInteger(Number(body.contextWindow)) ? Number(body.contextWindow) : 8,
      timeout: Number.isInteger(Number(body.timeout)) ? Number(body.timeout) : 20000,
      defaultSearchCountry: String(body.defaultSearchCountry || 'PL').toUpperCase(),
      modules: normalizeModules(body.modules),
      llm: {
        engine: String(body.llm?.engine || 'mistral'),
        maxTokens: Number.isInteger(Number(body.llm?.maxTokens)) ? Number(body.llm?.maxTokens) : 500,
        timeout: Number.isInteger(Number(body.llm?.timeout)) ? Number(body.llm?.timeout) : 20000
      },
      users: Array.isArray(body.users)
        ? mergeUsersWithExisting(
          body.users.map((u) => ({
            id: Number(u.id),
            role: (u.role === 'superuser' ? 'superuser' : 'user') as UserRole,
            alias: (u as BotUserEntry).alias ? String((u as BotUserEntry).alias) : undefined,
            prompt: normalizePrompt((u as BotUserEntry & { prompt?: string }).prompt)
          })) as BotUserEntry[],
          existingUsers
        )
        : existingUsers
    };
    if (body.tokenEnv) entry.tokenEnv = String(body.tokenEnv).trim();
    if (body.token) entry.token = String(body.token).trim();

    if (existing >= 0) {
      cfg.bots[existing] = entry;
    } else {
      cfg.bots.push(entry);
    }
    writeConfig(cfg);
    return res.json({ ok: true, bot: entry });
  });

  // DELETE /admin/bots/:botId — remove a bot
  app.delete('/admin/bots/:botId', (req: Request, res: Response) => {
    const botId = String(req.params.botId || '').trim();
    const cfg = readConfig();
    const before = cfg.bots.length;
    cfg.bots = cfg.bots.filter((b) => b.id !== botId);
    if (cfg.bots.length === before) {
      return res.status(404).json({ error: 'bot not found' });
    }
    writeConfig(cfg);
    return res.json({ ok: true });
  });

  // POST /admin/bots/:botId/users — add or update user in a bot
  app.post('/admin/bots/:botId/users', (req: Request, res: Response) => {
    const botId = String(req.params.botId || '').trim();
    const userId = Number(req.body?.id);
    const role: UserRole = req.body?.role === 'superuser' ? 'superuser' : 'user';
    const alias = req.body?.alias ? String(req.body.alias).trim() : '';
    const prompt = normalizePrompt(req.body?.prompt);

    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({ error: 'user id must be a positive integer' });
    }

    const cfg = readConfig();
    const bot = cfg.bots.find((b) => b.id === botId);
    if (!bot) return res.status(404).json({ error: 'bot not found' });

    if (!Array.isArray(bot.users)) bot.users = normalizeBotUsers(bot);
    const existing = bot.users.findIndex((u) => u.id === userId);
    if (existing >= 0) {
      bot.users[existing].role = role;
      bot.users[existing].alias = alias || bot.users[existing].alias;
      applyDefaultPrompt(bot.users[existing], prompt);
    } else {
      const created: BotUserEntry = { id: userId, role, alias: alias || undefined };
      applyDefaultPrompt(created, prompt);
      bot.users.push(created);
    }
    delete bot.allowedUsers;
    writeConfig(cfg);
    return res.json({
      ok: true,
      users: bot.users.map((u) => ({ id: u.id, role: u.role, alias: u.alias, prompt: extractPrompt(u) }))
    });
  });

  // DELETE /admin/bots/:botId/users/:userId — remove user from a bot
  app.delete('/admin/bots/:botId/users/:userId', (req: Request, res: Response) => {
    const botId = String(req.params.botId || '').trim();
    const userId = Number(req.params.userId);

    const cfg = readConfig();
    const bot = cfg.bots.find((b) => b.id === botId);
    if (!bot) return res.status(404).json({ error: 'bot not found' });

    if (!Array.isArray(bot.users)) bot.users = normalizeBotUsers(bot);
    const before = bot.users.length;
    bot.users = bot.users.filter((u) => u.id !== userId);
    if (bot.users.length === before) {
      return res.status(404).json({ error: 'user not found' });
    }
    delete bot.allowedUsers;
    writeConfig(cfg);
    return res.json({
      ok: true,
      users: bot.users.map((u) => ({ id: u.id, role: u.role, alias: u.alias, prompt: extractPrompt(u) }))
    });
  });

  // GET /admin/llm/engines — list configured LLM engines
  app.get('/admin/llm/engines', (_req: Request, res: Response) => {
    const PROVIDER_KEY_MAP: Record<string, string> = {
      mistral: 'MISTRAL_API_KEY',
      openai: 'OPENAI_API_KEY',
      anthropic: 'ANTHROPIC_API_KEY'
    };
    const MODEL_ENV_MAP: Record<string, string> = {
      mistral: 'MISTRAL_MODEL',
      openai: 'OPENAI_MODEL',
      anthropic: 'ANTHROPIC_MODEL'
    };
    const MODEL_DEFAULT_MAP: Record<string, string> = {
      mistral: 'mistral-large-latest',
      openai: 'gpt-4o-mini',
      anthropic: DEFAULT_ANTHROPIC_MODEL
    };
    const activeEngine = String(process.env.LLM_ENGINE || 'mistral').toLowerCase();
    const available = listProviders().filter(
      (name) => name in PROVIDER_KEY_MAP && Boolean(process.env[PROVIDER_KEY_MAP[name]]?.trim())
    );
    const engines = available.map((name) => ({
      engine: name,
      model: process.env[MODEL_ENV_MAP[name]] || MODEL_DEFAULT_MAP[name] || name,
      active: name === activeEngine
    }));
    return res.json({ engines });
  });

  // POST /admin/llm/test — test active LLM with a ping message
  app.post('/admin/llm/test', async (req: Request, res: Response) => {
    const requestedEngine = String(req.body?.engine || process.env.LLM_ENGINE || 'mistral').toLowerCase();
    const maxTokens = Number(process.env.MAX_TOKENS || 500);
    const timeout = Number(process.env.LLM_TIMEOUT_MS || 20000);

    const PROVIDER_KEY_MAP: Record<string, string> = {
      mistral: 'MISTRAL_API_KEY',
      openai: 'OPENAI_API_KEY',
      anthropic: 'ANTHROPIC_API_KEY'
    };
    const MODEL_ENV_MAP: Record<string, string> = {
      mistral: 'MISTRAL_MODEL',
      openai: 'OPENAI_MODEL',
      anthropic: 'ANTHROPIC_MODEL'
    };
    const MODEL_DEFAULT_MAP: Record<string, string> = {
      mistral: 'mistral-large-latest',
      openai: 'gpt-4o-mini',
      anthropic: DEFAULT_ANTHROPIC_MODEL
    };

    const availableEngines = listProviders().filter(
      (name) => name in PROVIDER_KEY_MAP && Boolean(process.env[PROVIDER_KEY_MAP[name]]?.trim())
    );

    const configuredEngines = availableEngines.map((name) => ({
      engine: name,
      model: process.env[MODEL_ENV_MAP[name]] || MODEL_DEFAULT_MAP[name] || name,
      active: name === requestedEngine
    }));

    const startMs = Date.now();
    try {
      const llmClient = createLLMClient({ engine: requestedEngine, maxTokens, timeout });
      const answer = await llmClient.callLLM([
        { role: 'user', content: 'Reply with exactly: "OK"' }
      ]);
      const respondedEngine = llmClient.getLastEngine();
      const model = process.env[MODEL_ENV_MAP[respondedEngine]] || MODEL_DEFAULT_MAP[respondedEngine] || respondedEngine;

      return res.json({
        ok: true,
        requestedEngine,
        respondedEngine,
        model,
        fallbackUsed: respondedEngine !== requestedEngine,
        latencyMs: Date.now() - startMs,
        response: answer.trim(),
        configuredEngines
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      return res.status(502).json({
        ok: false,
        requestedEngine,
        error: message,
        latencyMs: Date.now() - startMs,
        configuredEngines
      });
    }
  });
}
