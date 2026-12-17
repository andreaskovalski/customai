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

/** The single contract every LLM provider implements */
export interface LLMProvider {
  /** Unique engine id, for example 'mistral', 'openai', 'anthropic', 'ollama' */
  name: string;
  /** Send a list of messages and return the reply text */
  call(messages: ChatMessage[], options: LLMCallOptions): Promise<string>;
}

export interface LLMCallOptions {
  maxTokens: number;
  timeout: number;
}
