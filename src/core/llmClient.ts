import { ChatMessage, LLMProvider } from './types';
import { getProvider, registerProvider, listProviders } from './providers/registry';

export { registerProvider, listProviders };
export type { LLMProvider };

export interface LLMClientOptions {
  engine?: string;
  maxTokens?: number;
  timeout?: number;
}

// Provider name → env var that signals it's configured
const PROVIDER_KEY_MAP: Record<string, string> = {
  mistral: 'MISTRAL_API_KEY',
  openai: 'OPENAI_API_KEY',
  anthropic: 'ANTHROPIC_API_KEY'
  // ollama: no key needed, but also not reliable as auto-fallback
};

function isRetryableError(err: unknown): boolean {
  const status = (err as { response?: { status?: number } })?.response?.status;
  if (status !== undefined && (status === 429 || status >= 500)) return true;
  const code = (err as { code?: string })?.code;
  return code === 'ECONNABORTED' || code === 'ETIMEDOUT' || code === 'ECONNREFUSED' || code === 'ENOTFOUND';
}

function buildFallbackChain(primaryEngine: string): string[] {
  const all = listProviders().filter((name) => name in PROVIDER_KEY_MAP);
  const available = all.filter((name) => Boolean(process.env[PROVIDER_KEY_MAP[name]]?.trim()));
  // Primary engine first, then remaining available providers
  return [primaryEngine, ...available.filter((n) => n !== primaryEngine)];
}

export function createLLMClient(options: LLMClientOptions = {}) {
  const engineName = (options.engine || process.env.LLM_ENGINE || 'mistral').toLowerCase();
  const maxTokens = Number(options.maxTokens || 200);
  const timeout = Number(options.timeout || 20000);

  let lastUsedEngine = engineName;

  async function callLLM(messages: ChatMessage[]): Promise<string> {
    const chain = buildFallbackChain(engineName);
    let lastError: unknown;

    for (const engine of chain) {
      try {
        const provider = getProvider(engine);
        const result = await provider.call(messages, { maxTokens, timeout });
        if (engine !== engineName) {
          console.warn(`[LLM] Primary engine "${engineName}" unavailable, responded via fallback "${engine}"`);
        }
        lastUsedEngine = engine;
        return result;
      } catch (err) {
        lastError = err;
        const status = (err as { response?: { status?: number } })?.response?.status;
        const code = (err as { code?: string })?.code;
        if (!isRetryableError(err)) throw err; // other 4xx (bad key, invalid request): do not retry; 429 fails over
        console.warn(`[LLM] Engine "${engine}" failed (${status ?? code ?? 'error'}), trying next provider...`);
      }
    }

    throw lastError;
  }

  function getLastEngine(): string {
    return lastUsedEngine;
  }

  return { callLLM, getLastEngine };
}

