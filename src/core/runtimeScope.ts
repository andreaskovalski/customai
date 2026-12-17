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

export function resolveScopedStorePaths(scopeKey: string): ScopedStorePaths {
  const baseDir = path.join(RUNTIME_BOTS_ROOT, scopeKey);
  return {
    baseDir,
    contextFile: path.join(baseDir, 'context.json'),
    textStoreFile: path.join(baseDir, 'textstore.json'),
    memoryStoreFile: path.join(baseDir, 'memorystore.json')
  };
}
