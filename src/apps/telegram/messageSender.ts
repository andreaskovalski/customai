import TelegramBot from 'node-telegram-bot-api';

// Telegram limits a single message to 4096 characters.
const TELEGRAM_MAX_MESSAGE = 4096;
const TELEGRAM_CHUNK_DELAY_MS = 300;
const LONG_TEXT_LIMIT = 15000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function splitByQuestionBlocks(text: string): string[] {
  const normalized = text.trim();
  if (!normalized) return [];

  // Base case: blocks are separated by newlines before a new "Question" heading
  const splitByMarker = normalized
    .split(/\n+(?=(?:\*\*)?\s*Question(?:\s|:|\*|$))/gi)
    .map(s => s.trim())
    .filter(Boolean);

  if (splitByMarker.length >= 2) return splitByMarker;

  // Fallback to positional search (unusual format)
  const starts: number[] = [];
  const re = /(?:^|\n)\s*(?:\*\*)?\s*Question(?:\s|:|\*|$).*$/gim;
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
  const normalized = (text || '').trim();
  if (!normalized) return;

  if (normalized.length > LONG_TEXT_LIMIT) {
    const summary = `${normalized.slice(0, 500)}${normalized.length > 500 ? '\n\n...(the answer is too long; the full text is sent as a file)' : ''}`;
    await bot.sendMessage(chatId, summary);
    await bot.sendDocument(chatId, Buffer.from(normalized, 'utf-8'), {
      caption: 'Full answer in the attached file.'
    }, {
      filename: `response_${Date.now()}.txt`,
      contentType: 'text/plain'
    });
    return;
  }

  const blocks = splitByQuestionBlocks(normalized);
  const partsToSend = blocks.flatMap((block) => chunkText(block));
  for (let i = 0; i < partsToSend.length; i++) {
    await bot.sendMessage(chatId, partsToSend[i]);
    if (partsToSend.length > 1 && i < partsToSend.length - 1) {
      await sleep(TELEGRAM_CHUNK_DELAY_MS);
    }
  }
}

export const __testOnly = {
  splitByQuestionBlocks,
  chunkText
};
