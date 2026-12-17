export type Role = 'system' | 'user' | 'assistant';

export interface ContextLogEntry {
  role?: Role;
  message?: string;
  response?: string;
  time?: number;
  [key: string]: unknown;
}

export interface CustomAITraits {
  name?: string;
  character?: string;
  style?: string;
}

export interface CustomAIContext {
  traits?: CustomAITraits;
  mission?: string;
  logs: ContextLogEntry[];
}

export interface ChatMessage {
  role: Role;
  content: string;
}

/** Единый контракт любого LLM-провайдера */
export interface LLMProvider {
  /** Уникальный идентификатор движка, например 'mistral', 'openai', 'anthropic', 'ollama' */
  name: string;
  /** Отправить список сообщений и вернуть текст ответа */
  call(messages: ChatMessage[], options: LLMCallOptions): Promise<string>;
}

export interface LLMCallOptions {
  maxTokens: number;
  timeout: number;
}
