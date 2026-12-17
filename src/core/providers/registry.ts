import { LLMProvider } from '../types';
import { createMistralProvider } from './mistral';
import { createOpenAIProvider } from './openai';
import { createAnthropicProvider } from './anthropic';
import { createOllamaProvider } from './ollama';

const providers = new Map<string, LLMProvider>();

/** Register a provider by name. Overwrites an existing one with the same name. */
export function registerProvider(provider: LLMProvider): void {
  providers.set(provider.name.toLowerCase(), provider);
}

/** Get a provider by name. Throws if not found. */
export function getProvider(name: string): LLMProvider {
  const provider = providers.get(name.toLowerCase());
  if (!provider) {
    const available = [...providers.keys()].join(', ');
    throw new Error(`LLM provider "${name}" not found. Available: ${available || 'none'}`);
  }
  return provider;
}

/** Names of registered providers */
export function listProviders(): string[] {
  return [...providers.keys()];
}

// Built-in providers are always registered; the API key is checked at call time
registerProvider(createMistralProvider());
registerProvider(createOpenAIProvider());
registerProvider(createAnthropicProvider());
registerProvider(createOllamaProvider());


