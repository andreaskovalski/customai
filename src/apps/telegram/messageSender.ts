import TelegramBot from 'node-telegram-bot-api';

// Telegram ограничивает текст одного сообщения 4096 символами.
const TELEGRAM_MAX_MESSAGE = 4096;

function splitByQuestionBlocks(text: string): string[] {
  const normalized = text.trim();
  if (!normalized) return [];

  // Базовый сценарий: блоки разделены переводами строки перед новым заголовком "Вопрос"
  const splitByMarker = normalized
    .split(/\n+(?=(?:\*\*)?\s*Вопрос(?:\s|:|\*|$))/gi)
    .map(s => s.trim())
    .filter(Boolean);

  if (splitByMarker.length >= 2) return splitByMarker;

  // Fallback на позиционный поиск (если формат необычный)
  const starts: number[] = [];
  const re = /(?:^|\n)\s*(?:\*\*)?\s*Вопрос(?:\s|:|\*|$).*$/gim;
  let match: RegExpExecArray | null;
  while ((match = re.exec(normalized)) !== null) {
    starts.push(match.index);
  }

  if (starts.length < 2) return [normalized];

  const blocks: string[] = [];
  for (let i = 0; i < starts.length; i++) {
    const start = starts[i];
    const end = i + 1 < starts.length ? starts[i + 1] : normalized.length;
    const block = normalized.slice(start, end).trim();
    if (block) blocks.push(block);
  }

  return blocks.length ? blocks : [normalized];
}

function chunkText(text: string, maxLen: number = TELEGRAM_MAX_MESSAGE): string[] {
  const input = text.trim();
  if (!input) return [];
  if (input.length <= maxLen) return [input];

  const chunks: string[] = [];
  let rest = input;

  while (rest.length > maxLen) {
    let cut = rest.lastIndexOf('\n\n', maxLen);
    if (cut < Math.floor(maxLen * 0.5)) cut = rest.lastIndexOf('\n', maxLen);
    if (cut < Math.floor(maxLen * 0.5)) cut = rest.lastIndexOf(' ', maxLen);
    if (cut < 1) cut = maxLen;

    const part = rest.slice(0, cut).trim();
    if (part) chunks.push(part);
    rest = rest.slice(cut).trimStart();
  }

  if (rest) chunks.push(rest);
  return chunks;
}

export async function sendStructuredText(bot: TelegramBot, chatId: number, text: string): Promise<void> {
  const blocks = splitByQuestionBlocks(text);
  for (const block of blocks) {
    const parts = chunkText(block);
    for (const part of parts) {
      await bot.sendMessage(chatId, part);
    }
  }
}

export const __testOnly = {
  splitByQuestionBlocks,
  chunkText
};
