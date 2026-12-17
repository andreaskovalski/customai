import path from 'path';

export const RUNTIME_BOTS_ROOT = '.runtime/bots';

export interface ScopedStorePaths {
  baseDir: string;
  contextFile: string;
  textStoreFile: string;
  memoryStoreFile: string;
}

export function buildScopeKey(botId: string, purpose: string): string {
  return `${botId.trim()}__${purpose.trim()}`;
}

const SCOPE_KEY_RE = /^[A-Za-z0-9_-]{1,64}__[A-Za-z0-9_-]{1,32}$/;

export function resolveScopedStorePaths(scopeKey: string): ScopedStorePaths {
  // Defence in depth: the key becomes a directory name, so it must never contain path separators or dots.
  if (!SCOPE_KEY_RE.test(scopeKey)) throw new Error(`Invalid scope key: ${scopeKey}`);
  const baseDir = path.join(RUNTIME_BOTS_ROOT, scopeKey);
  return {
    baseDir,
    contextFile: path.join(baseDir, 'context.json'),
    textStoreFile: path.join(baseDir, 'textstore.json'),
    memoryStoreFile: path.join(baseDir, 'memorystore.json')
  };
}
