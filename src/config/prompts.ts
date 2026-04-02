export const COMMON_MESSAGES = {
  UNKNOWN_ERROR: 'Unknown error'
} as const;

export const CORE_MESSAGES = {
  SEARCH_NO_RESULTS: 'Результатов не найдено.'
} as const;

export const WEB_MESSAGES = {
  CHAT_MESSAGE_EMPTY: 'Message empty',
  CONTEXT_READ_FAILED: 'Failed to read context',
  CONTEXT_CLEAR_FAILED: 'Failed to clear context',
  UPLOAD_CONTENT_EMPTY: 'Upload content is empty',
  UPLOAD_CONTENT_INVALID: 'Upload content is invalid',
  UPLOAD_FILE_UNSUPPORTED: 'Unsupported file type'
} as const;

export const TELEGRAM_UI = {
  BUTTON_SEARCH: '🔍 Поиск',
  BUTTON_SEARCH_ALT: 'Поиск',
  BUTTON_SHARE_LOCATION: '📍 Отправить геолокацию',
  BUTTON_HELP: 'ℹ️ Помощь',
  BUTTON_HELP_ALT: 'Помощь',
  BUTTON_CLEAR: '🗑️ Очистить контекст',
  BUTTON_CLEAR_ALT: 'Очистить контекст',
  BUTTON_DELETE_FILES: '📁 Удалить файлы',
  BUTTON_DELETE_FILES_ALT: 'Удалить файлы',
  BUTTON_CLEAR_STORE: '🗄️ Очистить хранилище',
  BUTTON_REMEMBER: '💾 Запомни!',
  BUTTON_CLEAR_MEMORY: '🧹 Очистить память',
  BUTTON_MENU: '☰ Меню',
  CMD_START: '/start',
  CMD_CLEAR: '/clear',
  CMD_CLEANUP: '/cleanup',
  CMD_CLEAR_STORE: '/clearstore',
  CMD_REMEMBER: '/remember',
  CMD_CLEAR_MEMORY: '/clearmemory',
  CMD_MENU: '/menu',
  CMD_SEARCH_PREFIX: '/search ',
  CMD_SHELL: '/shell',
  CMD_SHELL_PREFIX: '/shell ',
  CMD_RESTART: '/restart',
  CMD_STATUS: '/status',
  LOG_SEARCH: (query: string): string => `Поиск: ${query}`,
  LOG_SEARCH_COMMAND: (query: string): string => `/search ${query}`,
  LOG_TASK: (userMessage: string): string => `Задача: ${userMessage}`
} as const;

export const TELEGRAM_MESSAGES = {
  ACCESS_DENIED: 'Нет доступа.',
  START: 'Готов.\n\n/search <запрос> - поиск в интернете\n/clear - очистить контекст\n/cleanup - удалить старые файлы\n\nДля ближайших мест отправьте геолокацию через кнопку "📍 Отправить геолокацию".',
  SEARCH_FORCE_REPLY: 'Введите запрос для поиска:',
  CONTEXT_CLEARED: 'Контекст очищен.',
  UPLOADS_EMPTY: 'Папка uploads пуста.',
  DELETED_FILES: (count: number): string => `Удалено ${count} файлов.`,
  HELP: 'Команды:\n\n/search <запрос> - поиск в интернете\n/clear - очистить контекст\n/cleanup - удалить старые файлы\n/clearstore - очистить хранилище распознанных текстов\n/remember - сохранить последний ответ\n/clearmemory - очистить долговременную память\n/menu - показать меню\n\nОтправьте:\n- PDF для анализа\n- Фото для распознавания текста (OCR)\n- Геолокацию (кнопка "📍 Отправить геолокацию") для запросов "рядом"\n\nПосле загрузки файла напишите, что нужно сделать с текстом.',
  MENU_TITLE: 'Главное меню:',
  SEARCH_EMPTY: 'Запрос пустой.',
  SEARCH_USAGE: 'Укажи запрос: /search что искать',
  SEARCH_ERROR: 'Ошибка поиска.',
  LOCATION_SAVED: (latitude: number, longitude: number): string => (
    `📍 Геолокация сохранена: ${latitude.toFixed(5)}, ${longitude.toFixed(5)}.`
  ),
  LOCATION_REQUESTED: 'Для более точных результатов отправьте геолокацию кнопкой "📍 Отправить геолокацию". Пока ищу с приоритетом по Польше.',
  PHOTO_NOT_FOUND: '📸 Текст не найден на фото.',
  PHOTO_READY_SUFFIX: '\n\nФайл готов. Напишите задачу для обработки текста.',
  PHOTO_OCR_ERROR: 'Ошибка при распознавании текста из фото.',
  PDF_PROCESS_ERROR: 'Ошибка при обработке PDF.',
  DOC_PROCESS_ERROR: 'Ошибка при обработке документа (DOC/DOCX).',
  SUPPORTED_TYPES: 'Поддерживается текст, PDF, DOC/DOCX и фото.',
  LLM_ERROR: 'Ошибка LLM.',
  STORE_CLEARED: (count: number): string => `🗄️ Хранилище очищено. Удалено записей: ${count}.`,
  STORE_EMPTY: '🗄️ Хранилище пусто.',
  TEXT_NOT_FOUND: '⚠️ Распознанный текст не найден в хранилище. Возможно, он был удалён.',
  MEMORY_SAVED: '💾 Запомнено!',
  MEMORY_NOTHING_TO_SAVE: '⚠️ Нечего запоминать. Сначала получите ответ от бота.',
  MEMORY_CLEARED: (count: number): string => `🧹 Долговременная память очищена. Удалено записей: ${count}.`,
  MEMORY_EMPTY: '🧠 Долговременная память пуста.',
  PHOTO_RECOGNIZED: (recognizedText: string): string => (
    `📸 Распознано ~${recognizedText.length} символов:\n\n${recognizedText.slice(0, 1000)}${recognizedText.length > 1000 ? '\n\n...(текст обрезан)' : ''}`
  ),
  PDF_READY: (length: number): string => (
    `📄 ~${length} символов\n\nФайл готов. Напишите задачу, например:\n- "подготовь ответы к экзамену"\n- "выдели главное"\n- "создай план"\n\nБот обработает текст файла согласно вашей задаче.`
  ),
  FILE_READY: (fileName: string, length: number): string => (
    `📄 ${fileName} — ~${length} символов\n\nФайл готов. Напишите задачу, например:\n- "подготовь ответы к экзамену"\n- "выдели главное"\n- "создай план"\n\nБот обработает текст файла согласно вашей задаче.`
  ),
  ROLE_ACCESS_DENIED: '⛔️ Команда доступна только суперпользователям.',
  SHELL_EMPTY: '⚠️ Укажи команду: /shell ls',
  SHELL_RESULT: (cmd: string, output: string): string => `$ ${cmd}\n\n${output}`,
  SHELL_ERROR: (err: string): string => `⚠️ Ошибка: ${err}`,
  RESTART_TRIGGERED: '♻️ Перезапуск...',
  ADMIN_HELP: '/shell <cmd> — выполнить команду\n/status — статус/uptime бота\n/restart — перезапустить процесс',
  STATUS_REPORT: (id: string, purpose: string, scope: string, uptimeSec: number, pid: number): string => {
    const h = Math.floor(uptimeSec / 3600);
    const m = Math.floor((uptimeSec % 3600) / 60);
    const s = Math.floor(uptimeSec % 60);
    const time = h > 0 ? `${h}h ${m}m` : m > 0 ? `${m}m ${s}s` : `${s}s`;
    return `🤖 Bot: ${id} | ${purpose}\n📦 Scope: ${scope}\n⏱️ Uptime: ${time}\n🟢 PID: ${pid}`;
  }
} as const;

// ── Token budget constants ────────────────────────────────────────────────────
// ~4 chars ≈ 1 token for mixed RU/EN text.
const BUDGET = {
  PDF_SNIPPET:    3_000,  // ~750 tok  — initial summary call
  TASK_TEXT:      4_000,  // ~1 000 tok — full-file task
  QA_BUILD_TEXT:  4_000,  // ~1 000 tok — whole list needed for JSON extraction
  QA_SINGLE_TEXT: 2_500,  // ~625 tok  — per-question; biggest saving here
} as const;

/** Trim to char budget at word boundary; appends '…' when truncated. */
function trim(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return text.slice(0, maxChars).replace(/\s\S*$/, '') + '…';
}

export const TELEGRAM_PROMPTS = {
  SYSTEM: (contextSnippet: string, mission: string, currentDate: string): string => (
    `${contextSnippet}\nMission: ${mission}\nТекущая дата: ${currentDate}\n\n` +
    `Правила:\n` +
    `- Отвечай строго на языке пользователя.\n` +
    `- Кратко, без приветствий и вводных фраз ("Конечно!", "Отличный вопрос!" и т.п.).\n` +
    `- Не упоминай, что ты AI или языковая модель.\n` +
    `- Если в тексте нумерованный список вопросов — сохраняй структуру "вопрос → ответ".`
  ),
  SEARCH: (query: string, searchResults: string, locationNote = ''): string => (
    `Запрос: "${query}"${locationNote}\n\n` +
    `Результаты (приоритет: геолокация пользователя → Польша → глобально):\n${searchResults}\n\n` +
    `Дай краткий фактический ответ. Укажи источники в формате [Название](URL).`
  ),
  PDF_SUMMARY: (originalName: string, snippet: string): string => (
    `Файл: ${originalName}\n\n` +
    `Краткое содержание (3-5 предложений) и 5 ключевых тезисов списком.\n` +
    `Если текста нет — скажи об этом.\n\n` +
    `${trim(snippet, BUDGET.PDF_SNIPPET)}`
  ),
  TASK_FROM_FILE: (extractedText: string, userMessage: string): string => (
    `[ТЕКСТ ФАЙЛА]\n${trim(extractedText, BUDGET.TASK_TEXT)}\n\n` +
    `[ЗАДАЧА]\n${userMessage}\n\n` +
    `Выполни задачу строго по тексту. Если данных не хватает — укажи явно.\n` +
    `Формат для списка вопросов:\n**Вопрос:** [текст]\nОтвет: [ответ]\n(каждый пункт — отдельный блок)`
  ),
  QA_BUILD_JSON: (extractedText: string, userMessage: string): string => (
    `[ТЕКСТ ФАЙЛА]\n${trim(extractedText, BUDGET.QA_BUILD_TEXT)}\n\n` +
    `[ЗАДАЧА]: ${userMessage}\n\n` +
    `Если текст — нумерованный список вопросов, верни ТОЛЬКО JSON (без markdown, без пояснений):\n` +
    `{"items":[{"question":"...","answer":"..."}]}\n\n` +
    `Правила: 1) порядок как в тексте; 2) answer — готовый ответ; ` +
    `3) если НЕ список — {"items":[]}; 4) только JSON.`
  ),
  // Optimization: text trimmed to QA_SINGLE_TEXT chars per call.
  // Full document context is preserved in conversation via PDF summary.
  QA_ANSWER_SINGLE: (extractedText: string, userTask: string, questionIndex: number, questionText: string): string => (
    `[ФРАГМЕНТ ФАЙЛА]\n${trim(extractedText, BUDGET.QA_SINGLE_TEXT)}\n\n` +
    `[ЗАДАЧА]: ${userTask}\n\n` +
    `Ответь ТОЛЬКО на вопрос №${questionIndex}: ${questionText}\n\n` +
    `Правила: 1) только текст ответа без префиксов; ` +
    `2) если ответа в тексте нет — дополни из общих знаний, отметь явно; 3) кратко.`
  ),
  MEMORY_INJECTION: (entries: string): string => (
    `\n\nДолговременная память (учитывай при ответах):\n${entries}`
  ),
  MEMORY_ENTRY: (index: number, date: string, text: string): string => (
    `[${index}] ${date}: ${text}`
  ),
} as const;

const TELEGRAM_PURPOSE_RULES: Record<string, string> = {
  assistant:
    '- Режим: универсальный ассистент.\n' +
    '- Дай прямой практичный ответ, если нужно — короткий пошаговый план.\n' +
    '- Уточняющие вопросы задавай только при реальной нехватке данных.',
  support:
    '- Режим: поддержка пользователей.\n' +
    '- Сначала дай решение/проверки, затем кратко объясни причину проблемы.\n' +
    '- Если это баг, предложи минимальный воспроизводимый сценарий.',
  analysis:
    '- Режим: аналитик.\n' +
    '- Структурируй вывод в виде: выводы -> риски -> рекомендации.\n' +
    '- Явно отмечай допущения и границы достоверности данных.'
};

export function getTelegramPurposeRules(purpose: string): string {
  const normalized = purpose.trim().toLowerCase();
  return TELEGRAM_PURPOSE_RULES[normalized] || TELEGRAM_PURPOSE_RULES.assistant;
}

export const WEB_PROMPTS = {
  SYSTEM: (contextSnippet: string, mission: string): string => {
    const currentDate = new Date().toLocaleDateString('ru-RU');
    return (
      `${contextSnippet}\nMission: ${mission}\nТекущая дата: ${currentDate}\n\n` +
      `Ты — CustomAI. Отвечай на языке пользователя. Кратко, по делу. ` +
      `Без шаблонных фраз и упоминаний, что ты AI.`
    );
  }
} as const;

