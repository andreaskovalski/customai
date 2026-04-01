import { ChatMessage, LLMProvider } from './types';
import { getProvider, registerProvider, listProviders } from './providers/registry';

export { registerProvider, listProviders };
export type { LLMProvider };

export interface LLMClientOptions {
  engine?: string;
  maxTokens?: number;
  timeout?: number;
}

export function createLLMClient(options: LLMClientOptions = {}) {
  const engineName = (options.engine || process.env.LLM_ENGINE || 'mistral').toLowerCase();
  const maxTokens = Number(options.maxTokens || 200);
  const timeout = Number(options.timeout || 20000);

  async function callLLM(messages: ChatMessage[]): Promise<string> {
    const provider: LLMProvider = getProvider(engineName);
    return provider.call(messages, { maxTokens, timeout });
  }

  return { callLLM };
}

