import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ChatFacade } from './chat.facade';

@Component({
  selector: 'app-chat-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './chat-page.component.html',
  styleUrl: './chat-page.component.scss'
})
export class ChatPageComponent {
  private readonly destroyRef = inject(DestroyRef);
  readonly facade = inject(ChatFacade);

  inputText = '';

  constructor() {
    this.facade
      .init()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
  }

  onPurposeChange(purpose: string): void {
    this.facade
      .setPurpose(purpose)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
  }

  onEngineChange(engine: string): void {
    this.facade.setEngine(engine);
  }

  onEnter(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files && input.files[0];
    if (!file) return;

    this.readAsBase64(file)
      .then((base64) => this.facade.uploadFile(file, base64)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe())
      .finally(() => {
        input.value = '';
      });
  }

  sendMessage(): void {
    const text = this.inputText.trim();
    if (!text) return;

    this.facade
      .sendMessage(text)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();

    this.inputText = '';
  }

  clearContext(): void {
    if (!confirm('Очистить контекст и логи Custom AI?')) return;
    this.facade
      .clearContext()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
  }

  removeUpload(): void {
    this.facade.removeUpload();
  }

  async downloadContext(purpose: string): Promise<void> {
    const context = await fetch(`/context?purpose=${encodeURIComponent(purpose)}`).then((r) => r.json());
    const blob = new Blob([JSON.stringify(context, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${purpose}-context.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  formatTime(ts: number): string {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  private readAsBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Не удалось прочитать файл'));
      reader.onload = () => {
        const value = String(reader.result || '');
        const comma = value.indexOf(',');
        resolve(comma >= 0 ? value.slice(comma + 1) : value);
      };
      reader.readAsDataURL(file);
    });
  }
}
