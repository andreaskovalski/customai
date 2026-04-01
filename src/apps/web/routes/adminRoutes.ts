import { Express, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';

const BOTS_CONFIG_FILE = path.resolve(process.cwd(), 'bots.config.json');

type UserRole = 'superuser' | 'user';

interface BotUserEntry {
  id: number;
  role: UserRole;
}

interface BotLLMConfig {
  engine: string;
  maxTokens: number;
  timeout: number;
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
  llm?: BotLLMConfig;
}

interface BotsFileConfig {
  bots: BotEntry[];
}

function readConfig(): BotsFileConfig {
  if (!fs.existsSync(BOTS_CONFIG_FILE)) return { bots: [] };
  return JSON.parse(fs.readFileSync(BOTS_CONFIG_FILE, 'utf-8')) as BotsFileConfig;
}

function writeConfig(cfg: BotsFileConfig): void {
  fs.writeFileSync(BOTS_CONFIG_FILE, JSON.stringify(cfg, null, 2), 'utf-8');
}

function normalizeBotUsers(entry: BotEntry): BotUserEntry[] {
  if (Array.isArray(entry.users) && entry.users.length > 0) {
    return entry.users.map((u) => ({
      id: Number(u.id),
      role: u.role === 'superuser' ? 'superuser' : 'user'
    }));
  }
  if (Array.isArray(entry.allowedUsers)) {
    return entry.allowedUsers.map((id) => ({ id: Number(id), role: 'user' as UserRole }));
  }
  return [];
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
      llm: b.llm ?? { engine: 'mistral', maxTokens: 500, timeout: 20000 },
      users: normalizeBotUsers(b)
    }));
    return res.json({ bots });
  });

  // PUT /admin/config — replace full config
  app.put('/admin/config', (req: Request, res: Response) => {
    const body = req.body as Partial<BotsFileConfig>;
    if (!Array.isArray(body.bots)) {
      return res.status(400).json({ error: 'bots must be an array' });
    }
    const filtered: BotEntry[] = body.bots.map((b) => {
      const entry: BotEntry = {
        id: String(b.id || '').trim(),
        purpose: String(b.purpose || 'assistant').trim(),
        contextWindow: Number.isInteger(Number(b.contextWindow)) ? Number(b.contextWindow) : 8,
        timeout: Number.isInteger(Number(b.timeout)) ? Number(b.timeout) : 20000,
        defaultSearchCountry: String(b.defaultSearchCountry || 'PL').toUpperCase(),
        llm: {
          engine: String(b.llm?.engine || 'mistral'),
          maxTokens: Number.isInteger(Number(b.llm?.maxTokens)) ? Number(b.llm?.maxTokens) : 500,
          timeout: Number.isInteger(Number(b.llm?.timeout)) ? Number(b.llm?.timeout) : 20000
        },
        users: Array.isArray(b.users) ? b.users.map((u) => ({
          id: Number(u.id),
          role: (u.role === 'superuser' ? 'superuser' : 'user') as UserRole
        })) : []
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
    const entry: BotEntry = {
      id,
      purpose: String(body.purpose || 'assistant').trim(),
      contextWindow: Number.isInteger(Number(body.contextWindow)) ? Number(body.contextWindow) : 8,
      timeout: Number.isInteger(Number(body.timeout)) ? Number(body.timeout) : 20000,
      defaultSearchCountry: String(body.defaultSearchCountry || 'PL').toUpperCase(),
      llm: {
        engine: String(body.llm?.engine || 'mistral'),
        maxTokens: Number.isInteger(Number(body.llm?.maxTokens)) ? Number(body.llm?.maxTokens) : 500,
        timeout: Number.isInteger(Number(body.llm?.timeout)) ? Number(body.llm?.timeout) : 20000
      },
      users: Array.isArray(body.users) ? body.users.map((u) => ({
        id: Number(u.id),
        role: (u.role === 'superuser' ? 'superuser' : 'user') as UserRole
      })) : []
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
    } else {
      bot.users.push({ id: userId, role });
    }
    delete bot.allowedUsers;
    writeConfig(cfg);
    return res.json({ ok: true, users: bot.users });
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
    return res.json({ ok: true, users: bot.users });
  });
}
