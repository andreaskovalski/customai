import { buildMessages } from '../../../core/messages';
import { createLLMClient } from '../../../core/llmClient';
import { createContextStore } from '../../../core/contextStore';
import { CustomAIContext } from '../../../core/types';
import { WEB_PROMPTS } from '../../../config/prompts';
import { UserPromptProfile } from '../../telegram/types';

export type ContextStore = ReturnType<typeof createContextStore>;
export type LLMClient = ReturnType<typeof createLLMClient>;

export function createSystemPrompt(
  context: CustomAIContext,
  userPromptProfile?: UserPromptProfile,
  variant: 'default' | 'fileTask' = 'default'
): string {
  const mergedName = userPromptProfile?.context?.traits?.name || context?.traits?.name || '';
  const mergedTraits = userPromptProfile?.context?.traits?.character || context?.traits?.character || '';
  const contextSnippet = mergedName || mergedTraits
    ? `Name: ${mergedName}; Traits: ${mergedTraits}`
    : '';

  const mission = userPromptProfile?.context?.mission || context?.mission || '';
  const notes = userPromptProfile?.context?.notes?.trim() || '';
  const defaultPrompt = userPromptProfile?.systemPrompts?.default?.trim() || '';
  const variantPrompt = variant === 'fileTask'
    ? userPromptProfile?.systemPrompts?.fileTask?.trim() || ''
    : '';
  const base = WEB_PROMPTS.SYSTEM(contextSnippet, mission);
  const extra = [notes, defaultPrompt, variantPrompt].filter(Boolean).join('\n\n');
  const extraBlock = extra ? `\n\nIndywidualne instrukcje:\n${extra}` : '';
  return `${base}${extraBlock}`;
}

export async function askLLM(
  userMessage: string,
  contextStore: ContextStore,
  llmClient: LLMClient,
  contextWindow: number,
  userPromptProfile?: UserPromptProfile
): Promise<string> {
  const context = contextStore.getContext();
  const messages = buildMessages({
    context,
    userMessage,
    windowSize: contextWindow,
    systemPrompt: createSystemPrompt(context, userPromptProfile, 'default')
  });

  const answer = await llmClient.callLLM(messages);
  contextStore.appendConversation(userMessage, answer);
  return answer;
}

export async function askLLMFromFile(
  userMessage: string,
  fileText: string,
  fileName: string,
  contextStore: ContextStore,
  llmClient: LLMClient,
  contextWindow: number,
  userPromptProfile?: UserPromptProfile
): Promise<string> {
  const context = contextStore.getContext();
  const clippedText = fileText.length > 4000 ? `${fileText.slice(0, 4000)}...` : fileText;
  const taskPrompt =
    `[ФАЙЛ: ${fileName}]\n` +
    `${clippedText}\n\n` +
    `[ЗАДАЧА]\n${userMessage}\n\n` +
    `Выполни задачу строго по тексту файла. Если данных недостаточно, укажи это явно.`;

  const messages = buildMessages({
    context,
    userMessage: taskPrompt,
    windowSize: contextWindow,
    systemPrompt: createSystemPrompt(context, userPromptProfile, 'fileTask')
  });

  const answer = await llmClient.callLLM(messages);
  contextStore.appendConversation(`Задача по файлу ${fileName}: ${userMessage}`, answer, { file: fileName });
  return answer;
}
