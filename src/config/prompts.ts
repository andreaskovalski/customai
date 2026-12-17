export const COMMON_MESSAGES = {
  UNKNOWN_ERROR: 'Unknown error'
} as const;

export const CORE_MESSAGES = {
  SEARCH_NO_RESULTS: 'No results found.'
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
  BUTTON_SEARCH: '🔍 Search',
  BUTTON_SEARCH_ALT: 'Search',
  BUTTON_SHARE_LOCATION: '📍 Share location',
  BUTTON_HELP: 'ℹ️ Help',
  BUTTON_HELP_ALT: 'Help',
  BUTTON_CLEAR: '🗑️ Clear context',
  BUTTON_CLEAR_ALT: 'Clear context',
  BUTTON_DELETE_FILES: '📁 Delete files',
  BUTTON_DELETE_FILES_ALT: 'Delete files',
  BUTTON_CLEAR_STORE: '🗄️ Clear store',
  BUTTON_REMEMBER: '💾 Remember!',
  BUTTON_CLEAR_MEMORY: '🧹 Clear memory',
  BUTTON_MENU: '☰ Menu',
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
  LOG_SEARCH: (query: string): string => `Search: ${query}`,
  LOG_SEARCH_COMMAND: (query: string): string => `/search ${query}`,
  LOG_TASK: (userMessage: string): string => `Task: ${userMessage}`
} as const;

export const TELEGRAM_MESSAGES = {
  ACCESS_DENIED: 'Access denied.',
  START: 'Ready.\n\n/search <query> - web search\n/clear - clear context\n/cleanup - delete old files\n\nFor nearby places, share your location with the button "📍 Share location".',
  SEARCH_FORCE_REPLY: 'Enter a search query:',
  CONTEXT_CLEARED: 'Context cleared.',
  UPLOADS_EMPTY: 'The uploads folder is empty.',
  DELETED_FILES: (count: number): string => `Deleted ${count} files.`,
  HELP: 'Commands:\n\n/search <query> - web search\n/clear - clear context\n/cleanup - delete old files\n/clearstore - clear the store of recognized texts\n/remember - save the last answer\n/clearmemory - clear long-term memory\n/menu - show the menu\n\nSend:\n- A PDF to analyze\n- A photo for text recognition (OCR)\n- Your location (button "📍 Share location") for "nearby" queries\n\nAfter uploading a file, write what to do with the text.',
  MENU_TITLE: 'Main menu:',
  SEARCH_EMPTY: 'The query is empty.',
  SEARCH_USAGE: 'Provide a query: /search what to look for',
  SEARCH_ERROR: 'Search error.',
  LOCATION_SAVED: (latitude: number, longitude: number): string => (
    `📍 Location saved: ${latitude.toFixed(5)}, ${longitude.toFixed(5)}.`
  ),
  LOCATION_REQUESTED: 'For more accurate results, share your location with the "📍 Share location" button. Searching with priority on Poland for now.',
  PHOTO_NOT_FOUND: '📸 No text found in the photo.',
  PHOTO_READY_SUFFIX: '\n\nFile ready. Write a task for processing the text.',
  PHOTO_OCR_ERROR: 'Error while recognizing text from the photo.',
  PDF_PROCESS_ERROR: 'Error while processing the PDF.',
  DOC_PROCESS_ERROR: 'Error while processing the document (DOC/DOCX).',
  SUPPORTED_TYPES: 'Supported: text, PDF, DOC/DOCX and photos.',
  LLM_ERROR: 'LLM error.',
  STORE_CLEARED: (count: number): string => `🗄️ Store cleared. Entries deleted: ${count}.`,
  STORE_EMPTY: '🗄️ The store is empty.',
  TEXT_NOT_FOUND: '⚠️ Recognized text not found in the store. It may have been deleted.',
  MEMORY_SAVED: '💾 Remembered!',
  MEMORY_NOTHING_TO_SAVE: '⚠️ Nothing to remember. Get a reply from the bot first.',
  MEMORY_CLEARED: (count: number): string => `🧹 Long-term memory cleared. Entries deleted: ${count}.`,
  MEMORY_EMPTY: '🧠 Long-term memory is empty.',
  PHOTO_RECOGNIZED: (recognizedText: string): string => (
    `📸 Recognized ~${recognizedText.length} characters:\n\n${recognizedText.slice(0, 1000)}${recognizedText.length > 1000 ? '\n\n...(text truncated)' : ''}`
  ),
  PDF_READY: (length: number): string => (
    `📄 ~${length} characters\n\nFile ready. Write a task, for example:\n- "prepare answers for the exam"\n- "highlight the key points"\n- "create a plan"\n\nThe bot will process the file text according to your task.`
  ),
  FILE_READY: (fileName: string, length: number): string => (
    `📄 ${fileName} — ~${length} characters\n\nFile ready. Write a task, for example:\n- "prepare answers for the exam"\n- "highlight the key points"\n- "create a plan"\n\nThe bot will process the file text according to your task.`
  ),
  ROLE_ACCESS_DENIED: '⛔️ This command is for superusers only.',
  SHELL_EMPTY: '⚠️ Provide a command: /shell ls',
  SHELL_RESULT: (cmd: string, output: string): string => `$ ${cmd}\n\n${output}`,
  SHELL_ERROR: (err: string): string => `⚠️ Error: ${err}`,
  RESTART_TRIGGERED: '♻️ Restarting...',
  ADMIN_HELP: '/shell <cmd> — run a command\n/status — bot status/uptime\n/restart — restart the process',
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
    `${contextSnippet}\nMission: ${mission}\nCurrent date: ${currentDate}\n\n` +
    `Rules:\n` +
    `- Answer strictly in the user's language.\n` +
    `- Be brief; no greetings or filler ("Sure!", "Great question!", etc.).\n` +
    `- Do not mention that you are an AI or a language model.\n` +
    `- If the text contains a numbered list of questions, keep the "question → answer" structure.`
  ),
  SEARCH: (query: string, searchResults: string, locationNote = ''): string => (
    `Query: "${query}"${locationNote}\n\n` +
    `Results (priority: user location → Poland → global):\n${searchResults}\n\n` +
    `Give a brief, factual answer. Cite sources as [Title](URL).`
  ),
  PDF_SUMMARY: (originalName: string, snippet: string): string => (
    `File: ${originalName}\n\n` +
    `A short summary (3-5 sentences) and 5 key points as a list.\n` +
    `If there is no text, say so.\n\n` +
    `${trim(snippet, BUDGET.PDF_SNIPPET)}`
  ),
  TASK_FROM_FILE: (extractedText: string, userMessage: string): string => (
    `[FILE TEXT]\n${trim(extractedText, BUDGET.TASK_TEXT)}\n\n` +
    `[TASK]\n${userMessage}\n\n` +
    `Do the task strictly from the text. If data is missing, say so explicitly.\n` +
    `Format for a list of questions:\n**Question:** [text]\nAnswer: [answer]\n(each item is a separate block)`
  ),
  QA_BUILD_JSON: (extractedText: string, userMessage: string): string => (
    `[FILE TEXT]\n${trim(extractedText, BUDGET.QA_BUILD_TEXT)}\n\n` +
    `[TASK]: ${userMessage}\n\n` +
    `If the text is a numbered list of questions, return ONLY JSON (no markdown, no explanations):\n` +
    `{"items":[{"question":"...","answer":"..."}]}\n\n` +
    `Rules: 1) keep the order of the text; 2) answer is the final answer; ` +
    `3) if it is NOT a list, return {"items":[]}; 4) JSON only.`
  ),
  // Optimization: text trimmed to QA_SINGLE_TEXT chars per call.
  // Full document context is preserved in conversation via PDF summary.
  QA_ANSWER_SINGLE: (extractedText: string, userTask: string, questionIndex: number, questionText: string): string => (
    `[FILE EXCERPT]\n${trim(extractedText, BUDGET.QA_SINGLE_TEXT)}\n\n` +
    `[TASK]: ${userTask}\n\n` +
    `Answer ONLY question #${questionIndex}: ${questionText}\n\n` +
    `Rules: 1) answer text only, no prefixes; ` +
    `2) if the text has no answer, fill in from general knowledge and mark it explicitly; 3) be brief.`
  ),
  MEMORY_INJECTION: (entries: string): string => (
    `\n\nLong-term memory (take into account when answering):\n${entries}`
  ),
  MEMORY_ENTRY: (index: number, date: string, text: string): string => (
    `[${index}] ${date}: ${text}`
  ),
} as const;

const TELEGRAM_PURPOSE_RULES: Record<string, string> = {
  assistant:
    '- Mode: general-purpose assistant.\n' +
    '- Give a direct, practical answer; add a short step-by-step plan if needed.\n' +
    '- Ask clarifying questions only when data is genuinely missing.',
  support:
    '- Mode: user support.\n' +
    '- Give the fix/checks first, then briefly explain the cause.\n' +
    '- If it is a bug, suggest a minimal reproduction.',
  analysis:
    '- Mode: analyst.\n' +
    '- Structure the output as: findings -> risks -> recommendations.\n' +
    '- State assumptions and the limits of data reliability explicitly.'
};

export function getTelegramPurposeRules(purpose: string): string {
  const normalized = purpose.trim().toLowerCase();
  return TELEGRAM_PURPOSE_RULES[normalized] || TELEGRAM_PURPOSE_RULES.assistant;
}

export const WEB_PROMPTS = {
  SYSTEM: (contextSnippet: string, mission: string): string => {
    const currentDate = new Date().toLocaleDateString('ru-RU');
    return (
      `${contextSnippet}\nMission: ${mission}\nCurrent date: ${currentDate}\n\n` +
      `You are CustomAI. Answer in the user's language. Be brief and to the point. ` +
      `No boilerplate phrases and no mentions of being an AI.`
    );
  }
} as const;

