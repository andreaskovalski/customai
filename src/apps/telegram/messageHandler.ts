import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import axios from 'axios';
import TelegramBot from 'node-telegram-bot-api';

import { searchBrave } from '../../core/search';
import { saveBufferToUploads, cleanupOldFiles } from '../../core/uploads';
import { recognizeImageText, extractPdfText } from '../../core/media';
import { COMMON_MESSAGES, TELEGRAM_MESSAGES, TELEGRAM_PROMPTS, TELEGRAM_UI } from '../../config/prompts';
import { getMainKeyboard } from './keyboard';
import { askLLM, buildBotMessages, formatMemoryContext } from './prompting';
import { sendStructuredText } from './messageSender';
import { hasAccess, isSuperuser } from './permissions';
import { MessageHandlerDeps } from './types';

const execAsync = promisify(exec);

async function processSearch(
  deps: MessageHandlerDeps,
  chatId: number,
  cacheKey: string,
  query: string,
  logMessage: string,
  memoryContext: string
): Promise<void> {
  const { bot, llmClient, contextStore, defaultSearchCountry, timeout, contextWindow, purpose, lastMessageCache } = deps;
  await bot.sendChatAction(chatId, 'typing');
  const searchResults = await searchBrave(query, { country: defaultSearchCountry, timeout });
  const searchPrompt = TELEGRAM_PROMPTS.SEARCH(query, searchResults);
  const answer = await llmClient.callLLM(buildBotMessages(contextStore, searchPrompt, contextWindow, purpose, memoryContext));
  contextStore.appendConversation(logMessage, answer);
  lastMessageCache[cacheKey] = { userMessage: query, botResponse: answer, timestamp: Date.now() };
  await sendStructuredText(bot, chatId, answer);
}

function cleanupUploads(): { deleted: number; exists: boolean } {
  return cleanupOldFiles({ baseDir: process.cwd(), maxAgeMs: 7 * 24 * 60 * 60 * 1000 });
}

export function createMessageHandler(deps: MessageHandlerDeps) {
  return async function onMessage(msg: TelegramBot.Message): Promise<void> {
    const {
      bot, botId, contextStore, llmClient, textStore, memoryStore,
      userFileCache, lastMessageCache, userRoles, scopeKey, purpose,
      contextWindow, timeout, fileCacheTtlMs
    } = deps;

    const userId = msg.from?.id;
    const chatId = msg.chat?.id;
    if (!userId || !chatId) return;

    const cacheKey = `${scopeKey}:${userId}`;

    if (!hasAccess(userId, userRoles)) {
      await bot.sendMessage(chatId, TELEGRAM_MESSAGES.ACCESS_DENIED);
      return;
    }

    // Память строится один раз на входящее сообщение и передаётся во все LLM-вызовы
    const memoryContext = formatMemoryContext(memoryStore.getRecent(10));

    // ── Суперпользователь ─────────────────────────────────────────────

    if (msg.text === TELEGRAM_UI.CMD_SHELL || msg.text?.startsWith(TELEGRAM_UI.CMD_SHELL_PREFIX)) {
      if (!isSuperuser(userId, userRoles)) {
        await bot.sendMessage(chatId, TELEGRAM_MESSAGES.ROLE_ACCESS_DENIED);
        return;
      }
      const shellCmd = msg.text?.startsWith(TELEGRAM_UI.CMD_SHELL_PREFIX)
        ? msg.text.slice(TELEGRAM_UI.CMD_SHELL_PREFIX.length).trim()
        : '';
      if (!shellCmd) { await bot.sendMessage(chatId, TELEGRAM_MESSAGES.SHELL_EMPTY); return; }
      await bot.sendChatAction(chatId, 'typing');
      try {
        const { stdout, stderr } = await execAsync(shellCmd, { timeout: 30_000, cwd: process.cwd() });
        const out = (stdout + stderr).trim() || '(нет вывода)';
        const truncated = out.length > 3000 ? out.slice(0, 3000) + '\n…(обрезано)' : out;
        await bot.sendMessage(chatId, TELEGRAM_MESSAGES.SHELL_RESULT(shellCmd, truncated));
      } catch (err: unknown) {
        const errMsg = err instanceof Error ? err.message.slice(0, 1000) : COMMON_MESSAGES.UNKNOWN_ERROR;
        await bot.sendMessage(chatId, TELEGRAM_MESSAGES.SHELL_ERROR(errMsg));
      }
      return;
    }

    if (msg.text === TELEGRAM_UI.CMD_RESTART) {
      if (!isSuperuser(userId, userRoles)) {
        await bot.sendMessage(chatId, TELEGRAM_MESSAGES.ROLE_ACCESS_DENIED);
        return;
      }
      await bot.sendMessage(chatId, TELEGRAM_MESSAGES.RESTART_TRIGGERED);
      setTimeout(() => process.exit(1), 1_000);
      return;
    }

    if (msg.text === TELEGRAM_UI.CMD_STATUS) {
      if (!isSuperuser(userId, userRoles)) {
        await bot.sendMessage(chatId, TELEGRAM_MESSAGES.ROLE_ACCESS_DENIED);
        return;
      }
      await bot.sendMessage(chatId, TELEGRAM_MESSAGES.STATUS_REPORT(botId, purpose, scopeKey, process.uptime(), process.pid));
      return;
    }

    // ── Команды ───────────────────────────────────────────────────────────────────

    if (msg.text === TELEGRAM_UI.CMD_START) {
      await bot.sendMessage(chatId, TELEGRAM_MESSAGES.START, getMainKeyboard());
      return;
    }

    if (msg.text === TELEGRAM_UI.BUTTON_SEARCH || msg.text === TELEGRAM_UI.BUTTON_SEARCH_ALT) {
      await bot.sendMessage(chatId, TELEGRAM_MESSAGES.SEARCH_FORCE_REPLY, { reply_markup: { force_reply: true } });
      return;
    }

    if (msg.text === TELEGRAM_UI.BUTTON_CLEAR || msg.text === TELEGRAM_UI.BUTTON_CLEAR_ALT || msg.text === TELEGRAM_UI.CMD_CLEAR) {
      contextStore.clearLogs();
      await bot.sendMessage(chatId, TELEGRAM_MESSAGES.CONTEXT_CLEARED);
      return;
    }

    if (msg.text === TELEGRAM_UI.BUTTON_DELETE_FILES || msg.text === TELEGRAM_UI.BUTTON_DELETE_FILES_ALT || msg.text === TELEGRAM_UI.CMD_CLEANUP) {
      const result = cleanupUploads();
      await bot.sendMessage(chatId, result.exists ? TELEGRAM_MESSAGES.DELETED_FILES(result.deleted) : TELEGRAM_MESSAGES.UPLOADS_EMPTY);
      return;
    }

    // ── Хранилище текстов ─────────────────────────────────────────────────────

    if (msg.text === TELEGRAM_UI.BUTTON_CLEAR_STORE || msg.text === TELEGRAM_UI.CMD_CLEAR_STORE) {
      const count = textStore.count();
      if (count === 0) { await bot.sendMessage(chatId, TELEGRAM_MESSAGES.STORE_EMPTY); return; }
      textStore.clear();
      await bot.sendMessage(chatId, TELEGRAM_MESSAGES.STORE_CLEARED(count));
      return;
    }

    // ── Долговременная память ─────────────────────────────────────────────────

    if (msg.text === TELEGRAM_UI.BUTTON_REMEMBER || msg.text === TELEGRAM_UI.CMD_REMEMBER) {
      const last = lastMessageCache[cacheKey];
      if (!last) {
        await bot.sendMessage(chatId, TELEGRAM_MESSAGES.MEMORY_NOTHING_TO_SAVE);
        return;
      }
      const id = `mem_${Date.now()}_${userId}`;
      memoryStore.save({ id, text: last.botResponse, source: 'assistant' });
      // Логируем ссылку в контекст беседы
      contextStore.appendLog({
        role: 'assistant',
        message: `[memory:${id}]`,
        memoryId: id,
        memorySnippet: last.botResponse.slice(0, 100)
      });
      await bot.sendMessage(chatId, TELEGRAM_MESSAGES.MEMORY_SAVED);
      return;
    }

    if (msg.text === TELEGRAM_UI.BUTTON_CLEAR_MEMORY || msg.text === TELEGRAM_UI.CMD_CLEAR_MEMORY) {
      const count = memoryStore.count();
      if (count === 0) { await bot.sendMessage(chatId, TELEGRAM_MESSAGES.MEMORY_EMPTY); return; }
      memoryStore.clear();
      await bot.sendMessage(chatId, TELEGRAM_MESSAGES.MEMORY_CLEARED(count));
      return;
    }

    if (msg.text === TELEGRAM_UI.BUTTON_HELP || msg.text === TELEGRAM_UI.BUTTON_HELP_ALT) {
      await bot.sendMessage(chatId, TELEGRAM_MESSAGES.HELP);
      return;
    }

    if (msg.text === TELEGRAM_UI.BUTTON_MENU || msg.text === TELEGRAM_UI.CMD_MENU) {
      await bot.sendMessage(chatId, TELEGRAM_MESSAGES.MENU_TITLE, getMainKeyboard());
      return;
    }

    // ── Поиск ────────────────────────────────────────────────────────────────

    if (msg.reply_to_message?.text === TELEGRAM_MESSAGES.SEARCH_FORCE_REPLY) {
      const query = (msg.text || '').trim();
      if (!query) { await bot.sendMessage(chatId, TELEGRAM_MESSAGES.SEARCH_EMPTY); return; }
      try {
          await processSearch(deps, chatId, cacheKey, query, TELEGRAM_UI.LOG_SEARCH(query), memoryContext);
      } catch (err) {
        console.error('Search error:', err instanceof Error ? err.message : COMMON_MESSAGES.UNKNOWN_ERROR);
        await bot.sendMessage(chatId, TELEGRAM_MESSAGES.SEARCH_ERROR);
      }
      return;
    }

    if (msg.text && msg.text.startsWith(TELEGRAM_UI.CMD_SEARCH_PREFIX)) {
      const query = msg.text.slice(TELEGRAM_UI.CMD_SEARCH_PREFIX.length).trim();
      if (!query) { await bot.sendMessage(chatId, TELEGRAM_MESSAGES.SEARCH_USAGE); return; }
      try {
          await processSearch(deps, chatId, cacheKey, query, TELEGRAM_UI.LOG_SEARCH_COMMAND(query), memoryContext);
      } catch (err) {
        console.error('Search error:', err instanceof Error ? err.message : COMMON_MESSAGES.UNKNOWN_ERROR);
        await bot.sendMessage(chatId, TELEGRAM_MESSAGES.SEARCH_ERROR);
      }
      return;
    }

    // ── Фото (OCR) ───────────────────────────────────────────────────────────

    if (msg.photo && msg.photo.length > 0) {
      try {
        await bot.sendChatAction(chatId, 'typing');
        const photoId = msg.photo[msg.photo.length - 1].file_id;
        const fileLink = await bot.getFileLink(photoId);
        const resp = await axios.get<ArrayBuffer>(fileLink, { responseType: 'arraybuffer', timeout });
        const buffer = Buffer.from(resp.data);

        const { uploadsDir, savedName, savedPath } = saveBufferToUploads(buffer, 'photo.jpg', process.cwd());
        const recognizedText = await recognizeImageText(savedPath, 'rus+eng+pol');

        try { fs.writeFileSync(path.join(uploadsDir, `${savedName}.txt`), recognizedText, 'utf-8'); } catch {}

        const storeId = `${Date.now()}_${savedName}`;
        textStore.save({ id: storeId, fileName: savedName, text: recognizedText, source: 'photo' });

        contextStore.appendLog({ role: 'user', message: `[photo:${savedName}]`, file: savedName, textStoreId: storeId });

        userFileCache[cacheKey] = { fileName: savedName, textStoreId: storeId, timestamp: Date.now() };

        const resultMsg = recognizedText.length > 0
          ? TELEGRAM_MESSAGES.PHOTO_RECOGNIZED(recognizedText)
          : TELEGRAM_MESSAGES.PHOTO_NOT_FOUND;

        await bot.sendMessage(chatId, `${resultMsg}${TELEGRAM_MESSAGES.PHOTO_READY_SUFFIX}`);
      } catch (err) {
        console.error('Photo OCR error:', err instanceof Error ? err.message : COMMON_MESSAGES.UNKNOWN_ERROR);
        await bot.sendMessage(chatId, TELEGRAM_MESSAGES.PHOTO_OCR_ERROR);
      }
      return;
    }

    // ── PDF ───────────────────────────────────────────────────────────────────

    if (msg.document && (msg.document.mime_type === 'application/pdf' || msg.document.file_name?.toLowerCase().endsWith('.pdf'))) {
      try {
        await bot.sendChatAction(chatId, 'upload_document');
        const fileLink = await bot.getFileLink(msg.document.file_id);
        const resp = await axios.get<ArrayBuffer>(fileLink, { responseType: 'arraybuffer', timeout });
        const buffer = Buffer.from(resp.data);

        const originalName = msg.document.file_name || 'file.pdf';
        const { uploadsDir, savedName, savedPath } = saveBufferToUploads(buffer, originalName, process.cwd());
        const extractedText = await extractPdfText(buffer, { savedPath, uploadsDir, minLength: 100 });

        try { fs.writeFileSync(path.join(uploadsDir, `${savedName}.txt`), extractedText, 'utf-8'); } catch {}

        const storeId = `${Date.now()}_${savedName}`;
        textStore.save({ id: storeId, fileName: savedName, text: extractedText, source: 'pdf' });

        contextStore.appendLog({ role: 'user', message: `[file:${savedName}]`, file: savedName, textStoreId: storeId });

        userFileCache[cacheKey] = { fileName: savedName, textStoreId: storeId, timestamp: Date.now() };

        await bot.sendMessage(chatId, TELEGRAM_MESSAGES.PDF_READY(extractedText.length));
      } catch (err) {
        console.error('PDF error:', err instanceof Error ? err.message : COMMON_MESSAGES.UNKNOWN_ERROR);
        await bot.sendMessage(chatId, TELEGRAM_MESSAGES.PDF_PROCESS_ERROR);
      }
      return;
    }

    // ── Текстовое сообщение ───────────────────────────────────────────────────

    const userMessage = msg.text;
    if (!userMessage) {
      await bot.sendMessage(chatId, TELEGRAM_MESSAGES.SUPPORTED_TYPES);
      return;
    }

    try {
      const cachedFile = userFileCache[cacheKey];
      const isFreshCache = cachedFile && (Date.now() - cachedFile.timestamp) < fileCacheTtlMs;

      if (isFreshCache) {
        const entry = textStore.get(cachedFile.textStoreId);
        if (!entry) {
          await bot.sendMessage(chatId, TELEGRAM_MESSAGES.TEXT_NOT_FOUND);
          delete userFileCache[cacheKey];
          return;
        }

        await bot.sendChatAction(chatId, 'typing');
        const taskPrompt = TELEGRAM_PROMPTS.TASK_FROM_FILE(entry.text, userMessage);
        const answer = await llmClient.callLLM(buildBotMessages(contextStore, taskPrompt, contextWindow, purpose, memoryContext));
        contextStore.appendConversation(TELEGRAM_UI.LOG_TASK(userMessage), answer, {
          related_file: cachedFile.fileName,
          textStoreId: cachedFile.textStoreId
        });

        lastMessageCache[cacheKey] = { userMessage, botResponse: answer, timestamp: Date.now() };
        await sendStructuredText(bot, chatId, answer);
        return;
      }

      // Обычный диалог
      const answer = await askLLM(llmClient, contextStore, userMessage, contextWindow, purpose, memoryContext);
      lastMessageCache[cacheKey] = { userMessage, botResponse: answer, timestamp: Date.now() };
      await sendStructuredText(bot, chatId, answer);
    } catch (err) {
      console.error('Bot error:', err instanceof Error ? err.message : COMMON_MESSAGES.UNKNOWN_ERROR);
      await bot.sendMessage(chatId, TELEGRAM_MESSAGES.LLM_ERROR);
    }
  };
}
