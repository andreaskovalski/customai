export type UserRole = 'superuser' | 'user';

export interface BotUser {
  id: number;
  role: UserRole;
}

export interface BotLLMConfig {
  engine: string;
  maxTokens: number;
  timeout: number;
}

export interface BotConfig {
  id: string;
  purpose: string;
  tokenEnv?: string;
  contextWindow: number;
  timeout: number;
  defaultSearchCountry: string;
  llm: BotLLMConfig;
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
  users: BotUser[];
}

export interface SaveUserPayload {
  id: number;
  role: UserRole;
}
