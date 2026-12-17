export type ChatRole = 'user' | 'assistant';

export interface ChatMessage {
  role: ChatRole;
  text: string;
  time: number;
}

export interface ModelOption {
  engine: string;
  model: string;
  label: string;
}

export interface ActiveUserProfile {
  botId: string;
  userId: number;
  label: string;
}

export interface UploadState {
  textStoreId: string;
  fileName: string;
  chars: number;
}

export interface ContextLogEntry {
  role?: 'user' | 'assistant' | 'system';
  message?: string;
  response?: string;
  time?: number;
}

export interface ContextResponse {
  logs?: ContextLogEntry[];
}

export interface ModelsResponse {
  models: ModelOption[];
  defaultEngine: string;
  profiles?: ActiveUserProfile[];
  defaultProfile?: { botId: string; userId: number } | null;
}

export interface UploadResponse {
  ok: boolean;
  textStoreId: string;
  fileName: string;
  chars: number;
  error?: string;
}

export interface ChatResponse {
  response?: string;
  error?: string;
}
