import { buildMessages } from '../../core/messages';
import { CustomAIContext } from '../../core/types';
import { MemoryEntry } from '../../core/memoryStore';
import { TELEGRAM_PROMPTS, getTelegramPurposeRules } from '../../config/prompts';
import { ContextStore, LLMClient, PromptVariant, UserPromptProfile } from './types';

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

export function createSystemPrompt(
  context: CustomAIContext,
  purpose: string,
  memoryContext?: string,
  userPromptProfile?: UserPromptProfile,
  promptVariant: PromptVariant = 'default'
): string {
  const mergedName = userPromptProfile?.context?.traits?.name || context?.traits?.name || '';
  const mergedTraits = userPromptProfile?.context?.traits?.character || context?.traits?.character || '';
  const contextSnippet = mergedName || mergedTraits
    ? `Name: ${mergedName}; Traits: ${mergedTraits}`
    : '';
  const currentDate = new Date().toLocaleDateString('ru-RU');
  const purposeRules = getTelegramPurposeRules(purpose);
  const mission = userPromptProfile?.context?.mission || context?.mission || '';
  const notes = userPromptProfile?.context?.notes?.trim() || '';
  const defaultPrompt = userPromptProfile?.systemPrompts?.default?.trim() || '';
  const variantPrompt = promptVariant === 'default'
    ? ''
    : (userPromptProfile?.systemPrompts?.[promptVariant] || '').trim();

  const base = TELEGRAM_PROMPTS.SYSTEM(contextSnippet, mission, currentDate);
  const memory = memoryContext ? TELEGRAM_PROMPTS.MEMORY_INJECTION(memoryContext) : '';
  const extraInstructions = [notes, defaultPrompt, variantPrompt].filter(Boolean).join('\n\n');
  const extraBlock = extraInstructions ? `\n\nИндивидуальные инструкции:\n${extraInstructions}` : '';

  return `${base}\n\nПравила режима (${purpose}):\n${purposeRules}${memory}${extraBlock}`;
}

export function buildBotMessages(
  contextStore: ContextStore,
  userMessage: string,
  contextWindow: number,
  purpose: string,
  memoryContext?: string,
  userPromptProfile?: UserPromptProfile,
  promptVariant: PromptVariant = 'default',
  userId?: number
) {
  const context = contextStore.getContext();
  return buildMessages({
    context,
    userMessage,
    windowSize: contextWindow,
    systemPrompt: createSystemPrompt(context, purpose, memoryContext, userPromptProfile, promptVariant),
    filterUserId: userId
  });
}

export async function askLLM(
  llmClient: LLMClient,
  contextStore: ContextStore,
  userMessage: string,
  contextWindow: number,
  purpose: string,
  memoryContext?: string,
  userPromptProfile?: UserPromptProfile,
  promptVariant: PromptVariant = 'default',
  userId?: number,
  /** The message text stored in context.json. Defaults to userMessage.
   *  Use when userMessage has been enriched (URL content, YouTube transcript) —
   *  store the original short user question, not the expanded content. */
  logAs?: string
): Promise<string> {
  const answer = await llmClient.callLLM(
    buildBotMessages(
      contextStore,
      userMessage,
      contextWindow,
      purpose,
      memoryContext,
      userPromptProfile,
      promptVariant,
      userId
    )
  );
  contextStore.appendConversation(logAs ?? userMessage, answer, userId !== undefined ? { userId } : {});
  return answer;
}
