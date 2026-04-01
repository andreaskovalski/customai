type ChatRole = 'assistant' | 'user';

interface UploadState {
  textStoreId: string;
  fileName: string;
  chars: number;
}

interface FileTextResponse {
  id?: string;
  fileName?: string;
  source?: string;
  createdAt?: number;
  chars?: number;
  text?: string;
  error?: string;
}

interface HighlightMatch {
  start: number;
  end: number;
}

interface ChatMessagePayload {
  role?: ChatRole;
  text?: string;
  time?: number;
}

interface ModelOption {
  engine: string;
  model: string;
  label: string;
}

interface ModelsResponse {
  models?: ModelOption[];
  defaultEngine?: string;
}

interface UploadResponse {
  ok?: boolean;
  error?: string;
  textStoreId?: string;
  fileName?: string;
  chars?: number;
}

interface ChatResponse {
  response?: string;
  error?: string;
}

interface ContextLogEntry {
  role?: ChatRole;
  message?: string;
  response?: string;
  time?: number;
}

interface ContextResponse {
  logs?: ContextLogEntry[];
}

function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el as T;
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function escapeHtml(text: string): string {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

class ChatApp {
  private feed: HTMLDivElement;
  private input: HTMLInputElement;
  private sendBtn: HTMLButtonElement;
  private loader: HTMLDivElement;
  private empty: HTMLDivElement;
  private modelSelect: HTMLSelectElement;

  private fileInput: HTMLInputElement;
  private attachBtn: HTMLButtonElement;
  private uploadStatus: HTMLDivElement;
  private uploadBadge: HTMLSpanElement;
  private viewUploadBtn: HTMLButtonElement;
  private downloadUploadBtn: HTMLButtonElement;
  private removeUploadBtn: HTMLButtonElement;

  private downloadBtn: HTMLButtonElement;
  private clearBtn: HTMLButtonElement;

  private fileModal: HTMLDivElement;
  private fileModalBackdrop: HTMLDivElement;
  private closeFileModalBtn: HTMLButtonElement;
  private copyFileTextBtn: HTMLButtonElement;
  private prevMatchBtn: HTMLButtonElement;
  private nextMatchBtn: HTMLButtonElement;
  private fileSearchInput: HTMLInputElement;
  private fileSearchMeta: HTMLSpanElement;
  private fileMeta: HTMLDivElement;
  private fileContent: HTMLPreElement;

  private activeUpload: UploadState | null = null;
  private currentFileText = '';
  private currentHighlights: HTMLElement[] = [];
  private currentMatchIndex = -1;

  constructor() {
    this.feed = byId<HTMLDivElement>('feed');
    this.input = byId<HTMLInputElement>('messageInput');
    this.sendBtn = byId<HTMLButtonElement>('sendBtn');
    this.loader = byId<HTMLDivElement>('loader');
    this.empty = byId<HTMLDivElement>('empty');
    this.modelSelect = byId<HTMLSelectElement>('modelSelect');

    this.fileInput = byId<HTMLInputElement>('fileInput');
    this.attachBtn = byId<HTMLButtonElement>('attachBtn');
    this.uploadStatus = byId<HTMLDivElement>('uploadStatus');
    this.uploadBadge = byId<HTMLSpanElement>('uploadBadge');
    this.viewUploadBtn = byId<HTMLButtonElement>('viewUploadBtn');
    this.downloadUploadBtn = byId<HTMLButtonElement>('downloadUploadBtn');
    this.removeUploadBtn = byId<HTMLButtonElement>('removeUploadBtn');

    this.downloadBtn = byId<HTMLButtonElement>('downloadBtn');
    this.clearBtn = byId<HTMLButtonElement>('clearBtn');

    this.fileModal = byId<HTMLDivElement>('fileModal');
    this.fileModalBackdrop = byId<HTMLDivElement>('fileModalBackdrop');
    this.closeFileModalBtn = byId<HTMLButtonElement>('closeFileModalBtn');
    this.copyFileTextBtn = byId<HTMLButtonElement>('copyFileTextBtn');
    this.prevMatchBtn = byId<HTMLButtonElement>('prevMatchBtn');
    this.nextMatchBtn = byId<HTMLButtonElement>('nextMatchBtn');
    this.fileSearchInput = byId<HTMLInputElement>('fileSearchInput');
    this.fileSearchMeta = byId<HTMLSpanElement>('fileSearchMeta');
    this.fileMeta = byId<HTMLDivElement>('fileMeta');
    this.fileContent = byId<HTMLPreElement>('fileContent');
  }

  async init(): Promise<void> {
    this.bindEvents();
    await this.loadModels();
    await this.loadInitialContext();
  }

  private bindEvents(): void {
    this.sendBtn.addEventListener('click', () => this.sendMessage());
    this.attachBtn.addEventListener('click', () => this.fileInput.click());

    this.fileInput.addEventListener('change', () => {
      const file = this.fileInput.files && this.fileInput.files[0];
      if (file) void this.uploadFile(file);
    });

    this.viewUploadBtn.addEventListener('click', () => {
      void this.openUploadedText();
    });

    this.downloadUploadBtn.addEventListener('click', () => {
      void this.downloadUploadedText();
    });
    this.copyFileTextBtn.addEventListener('click', () => {
      void this.copyFileText();
    });
    this.prevMatchBtn.addEventListener('click', () => this.focusMatch(-1));
    this.nextMatchBtn.addEventListener('click', () => this.focusMatch(1));
    this.fileSearchInput.addEventListener('input', () => this.applySearch());

    this.removeUploadBtn.addEventListener('click', () => this.setUploadStatus(null));
    this.closeFileModalBtn.addEventListener('click', () => this.closeFileModal());
    this.fileModalBackdrop.addEventListener('click', () => this.closeFileModal());
    document.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !this.fileModal.hidden) {
        this.closeFileModal();
      }
    });

    this.input.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        void this.sendMessage();
      }
    });

    this.downloadBtn.addEventListener('click', () => {
      void this.downloadContext();
    });

    this.clearBtn.addEventListener('click', () => {
      void this.clearContext();
    });
  }

  private async downloadContext(): Promise<void> {
    try {
      const r = await fetch('/context');
      if (!r.ok) throw new Error('Ошибка при получении контекста');
      const data = await r.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'context.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      alert('Ошибка: ' + message);
    }
  }

  private async clearContext(): Promise<void> {
    if (!confirm('Очистить контекст и логи Custom AI?')) return;
    try {
      const r = await fetch('/clear', { method: 'POST' });
      if (r.ok) {
        this.feed.innerHTML = '';
        const el = document.createElement('div');
        el.className = 'empty';
        el.textContent = 'Контекст очищен. Отправьте новое сообщение.';
        this.feed.appendChild(el);
      } else {
        alert('Не удалось очистить контекст');
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      alert('Ошибка: ' + message);
    }
  }

  private setUploadStatus(upload: UploadState | null): void {
    this.activeUpload = upload;
    if (!upload) {
      this.uploadStatus.style.display = 'none';
      this.uploadBadge.textContent = '';
      this.viewUploadBtn.disabled = true;
      this.downloadUploadBtn.disabled = true;
      return;
    }
    this.uploadStatus.style.display = 'flex';
    this.uploadBadge.textContent = 'Файл: ' + upload.fileName + ' (' + upload.chars + ' символов)';
    this.viewUploadBtn.disabled = false;
    this.downloadUploadBtn.disabled = false;
  }

  private escapeRegExp(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  private renderFileText(text: string, matches: HighlightMatch[] = []): void {
    this.currentFileText = text;

    if (!matches.length) {
      this.fileContent.textContent = text;
      this.currentHighlights = [];
      this.currentMatchIndex = -1;
      return;
    }

    let cursor = 0;
    let html = '';

    for (const match of matches) {
      html += escapeHtml(text.slice(cursor, match.start));
      html += '<mark>' + escapeHtml(text.slice(match.start, match.end)) + '</mark>';
      cursor = match.end;
    }

    html += escapeHtml(text.slice(cursor));
    this.fileContent.innerHTML = html;
    this.currentHighlights = Array.from(this.fileContent.querySelectorAll('mark')) as HTMLElement[];
    this.currentMatchIndex = -1;
  }

  private updateSearchMeta(): void {
    if (!this.currentHighlights.length) {
      this.fileSearchMeta.textContent = this.fileSearchInput.value.trim() ? '0 совп.' : '';
      this.prevMatchBtn.disabled = true;
      this.nextMatchBtn.disabled = true;
      return;
    }

    const indexLabel = this.currentMatchIndex >= 0 ? this.currentMatchIndex + 1 : 1;
    this.fileSearchMeta.textContent = indexLabel + '/' + this.currentHighlights.length;
    this.prevMatchBtn.disabled = false;
    this.nextMatchBtn.disabled = false;
  }

  private applySearch(): void {
    const query = this.fileSearchInput.value.trim();
    if (!query) {
      this.renderFileText(this.currentFileText);
      this.updateSearchMeta();
      return;
    }

    const regex = new RegExp(this.escapeRegExp(query), 'gi');
    const matches: HighlightMatch[] = [];
    let match: RegExpExecArray | null;

    while ((match = regex.exec(this.currentFileText)) !== null) {
      matches.push({ start: match.index, end: match.index + match[0].length });
      if (match[0].length === 0) break;
    }

    this.renderFileText(this.currentFileText, matches);
    if (this.currentHighlights.length) {
      this.focusMatch(1, true);
    } else {
      this.updateSearchMeta();
    }
  }

  private focusMatch(direction: 1 | -1, reset = false): void {
    if (!this.currentHighlights.length) {
      this.updateSearchMeta();
      return;
    }

    if (reset || this.currentMatchIndex === -1) {
      this.currentMatchIndex = direction === -1 ? this.currentHighlights.length - 1 : 0;
    } else {
      this.currentMatchIndex = (this.currentMatchIndex + direction + this.currentHighlights.length) % this.currentHighlights.length;
    }

    for (const mark of this.currentHighlights) {
      mark.classList.remove('active');
    }

    const active = this.currentHighlights[this.currentMatchIndex];
    active.classList.add('active');
    active.scrollIntoView({ behavior: 'smooth', block: 'center' });
    this.updateSearchMeta();
  }

  private async fetchUploadedText(): Promise<FileTextResponse> {
    if (!this.activeUpload) {
      throw new Error('Сначала загрузите файл');
    }

    const resp = await fetch('/files/' + encodeURIComponent(this.activeUpload.textStoreId));
    const data = await resp.json() as FileTextResponse;
    if (!resp.ok || typeof data.text !== 'string' || !data.fileName) {
      throw new Error(data.error || 'Не удалось загрузить текст файла');
    }
    return data;
  }

  private async openUploadedText(): Promise<void> {
    try {
      this.setBusy(true);
      const data = await this.fetchUploadedText();
      this.fileMeta.textContent = data.fileName + ' • ' + String(data.chars || data.text?.length || 0) + ' символов';
      this.fileSearchInput.value = '';
      this.fileSearchMeta.textContent = '';
      this.renderFileText(data.text || '');
      this.updateSearchMeta();
      this.fileModal.hidden = false;
      this.fileSearchInput.focus();
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      this.appendMessage({ role: 'assistant', text: 'Ошибка просмотра файла: ' + message, time: Date.now() });
    } finally {
      this.setBusy(false);
    }
  }

  private async downloadUploadedText(): Promise<void> {
    try {
      const data = await this.fetchUploadedText();
      const blob = new Blob([data.text || ''], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = data.fileName + '.txt';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      this.appendMessage({ role: 'assistant', text: 'Ошибка скачивания файла: ' + message, time: Date.now() });
    }
  }

  private async copyFileText(): Promise<void> {
    try {
      if (!this.currentFileText) {
        throw new Error('Нет текста для копирования');
      }
      await navigator.clipboard.writeText(this.currentFileText);
      this.appendMessage({ role: 'assistant', text: 'Полный текст файла скопирован в буфер обмена.', time: Date.now() });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      this.appendMessage({ role: 'assistant', text: 'Ошибка копирования: ' + message, time: Date.now() });
    }
  }

  private closeFileModal(): void {
    this.fileModal.hidden = true;
  }

  private setBusy(isBusy: boolean): void {
    this.loader.style.display = isBusy ? 'inline-block' : 'none';
    this.sendBtn.disabled = isBusy;
    this.attachBtn.disabled = isBusy;
    this.input.disabled = isBusy;
  }

  private appendMessage(payload: ChatMessagePayload): void {
    const role = payload.role || 'assistant';
    const text = payload.text || '';
    const time = payload.time || Date.now();

    this.empty.style.display = 'none';

    const post = document.createElement('div');
    post.className = 'post';

    const avatar = document.createElement('div');
    avatar.className = 'avatar';
    avatar.textContent = role === 'user' ? 'Я' : 'М';

    const bubbleWrap = document.createElement('div');
    const meta = document.createElement('div');
    meta.className = 'meta';
    meta.textContent = (role === 'user' ? 'Вы' : 'Custom AI') + ' • ' + formatTime(time);

    const bubble = document.createElement('div');
    bubble.className = 'bubble ' + (role === 'user' ? 'user' : '');
    bubble.innerHTML = escapeHtml(text).replace(/\n/g, '<br>');

    bubbleWrap.appendChild(meta);
    bubbleWrap.appendChild(bubble);

    if (role === 'user') {
      post.appendChild(bubbleWrap);
      post.appendChild(avatar);
    } else {
      post.appendChild(avatar);
      post.appendChild(bubbleWrap);
    }

    this.feed.appendChild(post);
    this.feed.scrollTop = this.feed.scrollHeight;
  }

  private async loadModels(): Promise<void> {
    try {
      const resp = await fetch('/models');
      if (!resp.ok) throw new Error('Не удалось загрузить список моделей');

      const data = await resp.json() as ModelsResponse;
      const models = Array.isArray(data.models) ? data.models : [];

      this.modelSelect.innerHTML = '';

      if (!models.length) {
        const option = document.createElement('option');
        option.value = '';
        option.textContent = 'Нет доступных моделей';
        this.modelSelect.appendChild(option);
        this.modelSelect.disabled = true;
        this.sendBtn.disabled = true;
        return;
      }

      for (const m of models) {
        const option = document.createElement('option');
        option.value = m.engine;
        option.textContent = m.label;
        if (m.engine === data.defaultEngine) option.selected = true;
        this.modelSelect.appendChild(option);
      }

      this.modelSelect.disabled = false;
      this.sendBtn.disabled = false;
    } catch {
      this.modelSelect.innerHTML = '';
      const option = document.createElement('option');
      option.value = '';
      option.textContent = 'Ошибка загрузки моделей';
      this.modelSelect.appendChild(option);
      this.modelSelect.disabled = true;
      this.sendBtn.disabled = true;
    }
  }

  private async loadInitialContext(): Promise<void> {
    try {
      const r = await fetch('/context');
      if (!r.ok) return;

      const data = await r.json() as ContextResponse;
      if (data.logs && data.logs.length) {
        this.empty.style.display = 'none';
        for (const l of data.logs) {
          this.appendMessage({
            role: l.role === 'user' ? 'user' : 'assistant',
            text: (l.message ? l.message : l.response) + (l.response ? '\n\n' + l.response : ''),
            time: l.time || Date.now()
          });
        }
      }
    } catch {
      console.warn('no context');
    }
  }

  private async uploadFile(file: File): Promise<void> {
    const base64 = await this.readFileAsBase64(file);

    this.setBusy(true);

    try {
      const resp = await fetch('/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          contentBase64: base64
        })
      });

      const data = await resp.json() as UploadResponse;
      if (!resp.ok || !data.ok || !data.textStoreId || !data.fileName || typeof data.chars !== 'number') {
        throw new Error(data.error || resp.statusText);
      }

      this.setUploadStatus({
        textStoreId: data.textStoreId,
        fileName: data.fileName,
        chars: data.chars
      });

      this.appendMessage({
        role: 'assistant',
        text: 'Файл загружен: ' + data.fileName + '. Теперь напишите задачу по тексту файла.',
        time: Date.now()
      });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      this.appendMessage({
        role: 'assistant',
        text: 'Ошибка загрузки файла: ' + message,
        time: Date.now()
      });
    } finally {
      this.setBusy(false);
      this.fileInput.value = '';
      this.input.focus();
    }
  }

  private readFileAsBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Не удалось прочитать файл'));
      reader.onload = () => {
        const result = String(reader.result || '');
        const comma = result.indexOf(',');
        resolve(comma >= 0 ? result.slice(comma + 1) : result);
      };
      reader.readAsDataURL(file);
    });
  }

  private async sendMessage(): Promise<void> {
    const value = this.input.value.trim();
    if (!value) return;

    this.appendMessage({ role: 'user', text: value, time: Date.now() });
    this.input.value = '';
    this.input.focus();
    this.setBusy(true);

    try {
      const selectedEngine = this.modelSelect.value || undefined;
      const payload = {
        message: value,
        engine: selectedEngine,
        textStoreId: this.activeUpload ? this.activeUpload.textStoreId : undefined
      };

      const resp = await fetch('/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await resp.json() as ChatResponse;
      if (resp.ok && data.response) {
        this.appendMessage({ role: 'assistant', text: data.response, time: Date.now() });
      } else {
        this.appendMessage({
          role: 'assistant',
          text: 'Ошибка: ' + (data.error || resp.statusText),
          time: Date.now()
        });
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      this.appendMessage({ role: 'assistant', text: 'Ошибка сети: ' + message, time: Date.now() });
    } finally {
      this.setBusy(false);
      this.input.focus();
    }
  }
}

const app = new ChatApp();
void app.init();
