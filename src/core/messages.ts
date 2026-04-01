import { ChatMessage, CustomAIContext } from './types';

interface BuildMessagesOptions {
  context?: CustomAIContext;
  userMessage?: string;
  windowSize?: number;
  systemPrompt?: string;
}

export function buildMessages(options: BuildMessagesOptions = {}): ChatMessage[] {
  const context = options.context || { logs: [] };
  const userMessage = options.userMessage || '';
  const windowSize = Number.isInteger(options.windowSize) ? (options.windowSize as number) : 8;
  const systemPrompt = options.systemPrompt || '';

  const messages: ChatMessage[] = [{ role: 'system', content: systemPrompt }];
  const logs = Array.isArray(context.logs) ? context.logs : [];
  const start = Math.max(0, logs.length - windowSize);

  for (let i = start; i < logs.length; i++) {
    const entry = logs[i];
    if (entry.role === 'user' && entry.message) {
      messages.push({ role: 'user', content: entry.message });
    }
    if (entry.response) {
      messages.push({ role: 'assistant', content: entry.response });
    }
  }

  messages.push({ role: 'user', content: userMessage });
  return messages;
}

