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

export interface LlmTestEngineInfo {
  engine: string;
  model: string;
  active: boolean;
}

export interface LlmEnginesResponse {
  engines: LlmTestEngineInfo[];
}

export interface LlmTestResult {
  ok: boolean;
  requestedEngine: string;
  respondedEngine?: string;
  model?: string;
  fallbackUsed?: boolean;
  latencyMs: number;
  response?: string;
  error?: string;
  configuredEngines: LlmTestEngineInfo[];
}
