import { buildMessages } from '../../core/messages';
import { CustomAIContext } from '../../core/types';
import { MemoryEntry } from '../../core/memoryStore';
import { TELEGRAM_PROMPTS, getTelegramPurposeRules } from '../../config/prompts';
import { ContextStore, LLMClient } from './types';

/** Форматирует записи памяти для инжекции в системный промпт */
export function formatMemoryContext(entries: MemoryEntry[], maxEntries = 10): string {
  if (!entries.length) return '';
  return entries
    .slice(0, maxEntries)
    .map((e, i) => {
      const date = new Date(e.createdAt).toLocaleDateString('ru-RU');
      const text = e.text.length > 200 ? `${e.text.slice(0, 200)}…` : e.text;
      return TELEGRAM_PROMPTS.MEMORY_ENTRY(i + 1, date, text);
    })
    .join('\n');
}

export function createSystemPrompt(context: CustomAIContext, purpose: string, memoryContext?: string): string {
  const contextSnippet = context?.traits
    ? `Name: ${context.traits.name}; Traits: ${context.traits.character}`
    : '';
  const currentDate = new Date().toLocaleDateString('ru-RU');
  const purposeRules = getTelegramPurposeRules(purpose);

  const base = TELEGRAM_PROMPTS.SYSTEM(contextSnippet, context?.mission || '', currentDate);
  const memory = memoryContext ? TELEGRAM_PROMPTS.MEMORY_INJECTION(memoryContext) : '';
  return `${base}\n\nПравила режима (${purpose}):\n${purposeRules}${memory}`;
}

export function buildBotMessages(
  contextStore: ContextStore,
  userMessage: string,
  contextWindow: number,
  purpose: string,
  memoryContext?: string
) {
  const context = contextStore.getContext();
  return buildMessages({
    context,
    userMessage,
    windowSize: contextWindow,
    systemPrompt: createSystemPrompt(context, purpose, memoryContext)
  });
}

export async function askLLM(
  llmClient: LLMClient,
  contextStore: ContextStore,
  userMessage: string,
  contextWindow: number,
  purpose: string,
  memoryContext?: string
): Promise<string> {
  const answer = await llmClient.callLLM(buildBotMessages(contextStore, userMessage, contextWindow, purpose, memoryContext));
  contextStore.appendConversation(userMessage, answer);
  return answer;
}
