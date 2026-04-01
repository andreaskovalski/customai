import { buildMessages } from '../../../core/messages';
import { createLLMClient } from '../../../core/llmClient';
import { createContextStore } from '../../../core/contextStore';
import { CustomAIContext } from '../../../core/types';
import { WEB_PROMPTS } from '../../../config/prompts';

export type ContextStore = ReturnType<typeof createContextStore>;
export type LLMClient = ReturnType<typeof createLLMClient>;

export function createSystemPrompt(context: CustomAIContext): string {
  const contextSnippet = context?.traits
    ? `Name: ${context.traits.name}; Traits: ${context.traits.character}`
    : '';

  return WEB_PROMPTS.SYSTEM(contextSnippet, context?.mission || '');
}

export async function askLLM(
  userMessage: string,
  contextStore: ContextStore,
  llmClient: LLMClient,
  contextWindow: number
): Promise<string> {
  const context = contextStore.getContext();
  const messages = buildMessages({
    context,
    userMessage,
    windowSize: contextWindow,
    systemPrompt: createSystemPrompt(context)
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
  contextWindow: number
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
    systemPrompt: createSystemPrompt(context)
  });

  const answer = await llmClient.callLLM(messages);
  contextStore.appendConversation(`Задача по файлу ${fileName}: ${userMessage}`, answer, { file: fileName });
  return answer;
}
