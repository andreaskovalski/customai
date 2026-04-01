import { LLMProvider } from '../types';
import { createMistralProvider } from './mistral';
import { createOpenAIProvider } from './openai';
import { createAnthropicProvider } from './anthropic';
import { createOllamaProvider } from './ollama';

const providers = new Map<string, LLMProvider>();

/** Зарегистрировать провайдер по имени. Перезаписывает, если имя уже занято. */
export function registerProvider(provider: LLMProvider): void {
  providers.set(provider.name.toLowerCase(), provider);
}

/** Получить провайдер по имени. Бросает ошибку если не найден. */
export function getProvider(name: string): LLMProvider {
  const provider = providers.get(name.toLowerCase());
  if (!provider) {
    const available = [...providers.keys()].join(', ');
    throw new Error(`LLM provider "${name}" not found. Available: ${available || 'none'}`);
  }
  return provider;
}

/** Список зарегистрированных провайдеров */
export function listProviders(): string[] {
  return [...providers.keys()];
}

// Встроенные провайдеры — регистрируются всегда, API-ключ проверяется при вызове
registerProvider(createMistralProvider());
registerProvider(createOpenAIProvider());
registerProvider(createAnthropicProvider());
registerProvider(createOllamaProvider());


