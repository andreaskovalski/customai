export interface TelegramConfig {
  token: string;
  allowedUsers: number[];
  contextWindow: number;
  timeout: number;
  defaultSearchCountry: string;
  fileCacheTtlMs: number;
}

export function loadTelegramConfig(env: NodeJS.ProcessEnv = process.env): TelegramConfig {
  const token = env.TELEGRAM_BOT_TOKEN || '';
  if (!token) throw new Error('TELEGRAM_BOT_TOKEN not set');

  return {
    token,
    allowedUsers: (env.ALLOWED_USERS || '')
      .split(',')
      .map((s) => parseInt(s.trim(), 10))
      .filter(Boolean),
    contextWindow: parseInt(env.CONTEXT_WINDOW || '8', 10),
    timeout: parseInt(env.LLM_TIMEOUT_MS || '20000', 10),
    defaultSearchCountry: (env.DEFAULT_SEARCH_COUNTRY || 'PL').toUpperCase(),
    fileCacheTtlMs: 5 * 60 * 1000
  };
}

