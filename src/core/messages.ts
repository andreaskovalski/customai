import { ChatMessage, CustomAIContext } from './types';

interface BuildMessagesOptions {
  context?: CustomAIContext;
  userMessage?: string;
  windowSize?: number;
  systemPrompt?: string;
  /** When set, only log entries with matching userId (or no userId) are included. */
  filterUserId?: number;
}

/** Returns true for file-upload marker entries that carry no conversational value. */
function isFileMarker(message: string | undefined, response: string | undefined): boolean {
  if (response) return false;
  return Boolean(message && /^\[(photo|file|web-file):/.test(message));
}

export function buildMessages(options: BuildMessagesOptions = {}): ChatMessage[] {
  const context = options.context || { logs: [] };
  const userMessage = options.userMessage || '';
  const windowSize = Number.isInteger(options.windowSize) ? (options.windowSize as number) : 8;
  const systemPrompt = options.systemPrompt || '';
  const filterUserId = options.filterUserId;

  const messages: ChatMessage[] = [{ role: 'system', content: systemPrompt }];
  const logs = Array.isArray(context.logs) ? context.logs : [];

  // Filter out file-upload markers and (if filterUserId set) other users' entries,
  // then take the last windowSize conversation turns.
  const conversational = logs.filter((entry) => {
    if (isFileMarker(entry.message as string | undefined, entry.response as string | undefined)) return false;
    if (filterUserId !== undefined && entry.userId !== undefined && entry.userId !== filterUserId) return false;
    return true;
  });

  const start = Math.max(0, conversational.length - windowSize);
  for (let i = start; i < conversational.length; i++) {
    const entry = conversational[i];
    if (entry.role === 'user' && entry.message) {
      messages.push({ role: 'user', content: entry.message as string });
    }
    if (entry.response) {
      messages.push({ role: 'assistant', content: entry.response as string });
    }
  }

  messages.push({ role: 'user', content: userMessage });
  return messages;
}


