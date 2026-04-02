export type UserRole = 'superuser' | 'user';

export interface BotUser {
  id: number;
  role: UserRole;
  alias?: string;
  prompt?: string;
}

export interface BotLLMConfig {
  engine: string;
  maxTokens: number;
  timeout: number;
}

export interface BotModule {
  key: string;
  enabled: boolean;
  config?: Record<string, unknown>;
}

export interface BotConfig {
  id: string;
  purpose: string;
  tokenEnv?: string;
  contextWindow: number;
  timeout: number;
  defaultSearchCountry: string;
  llm: BotLLMConfig;
  modules?: BotModule[];
  users: BotUser[];
}

export interface AdminConfig {
  bots: BotConfig[];
}

export interface SaveBotPayload {
  id: string;
  purpose: string;
  tokenEnv?: string;
  contextWindow: number;
  timeout: number;
  defaultSearchCountry: string;
  llm: BotLLMConfig;
  modules?: BotModule[];
  users: BotUser[];
}

export interface SaveUserPayload {
  id: number;
  role: UserRole;
  alias?: string;
  prompt?: string;
}
