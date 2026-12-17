import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ChatFacade } from './chat.facade';
import { authHeaders } from '../../core/services/auth';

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
  isDropActive = false;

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

  onActiveProfileChange(profileKey: string): void {
    this.facade.setActiveProfile(profileKey);
  }

  onEnter(event: KeyboardEvent): void {
    // Keep Enter for new lines; Ctrl/Cmd+Enter sends the message.
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files && input.files[0];
    if (!file) return;

    this.uploadFile(file)
      .finally(() => {
        input.value = '';
      });
  }

  onPaste(event: ClipboardEvent): void {
    const items = event.clipboardData?.items;
    if (!items?.length) return;

    for (const item of Array.from(items)) {
      if (item.kind !== 'file') continue;
      const file = item.getAsFile();
      if (!file) continue;
      event.preventDefault();
      void this.uploadFile(file);
      return;
    }
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.isDropActive = true;
  }

  onDragLeave(): void {
    this.isDropActive = false;
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDropActive = false;
    const file = event.dataTransfer?.files?.[0];
    if (!file) return;
    void this.uploadFile(file);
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
    if (!confirm('Clear Custom AI context and logs?')) return;
    this.facade
      .clearContext()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
  }

  removeUpload(): void {
    this.facade.removeUpload();
  }

  async downloadContext(purpose: string): Promise<void> {
    const context = await fetch(`/context?purpose=${encodeURIComponent(purpose)}`, { headers: authHeaders() }).then((r) => r.json());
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
      reader.onerror = () => reject(new Error('Could not read the file'));
      reader.onload = () => {
        const value = String(reader.result || '');
        const comma = value.indexOf(',');
        resolve(comma >= 0 ? value.slice(comma + 1) : value);
      };
      reader.readAsDataURL(file);
    });
  }

  private async uploadFile(file: File): Promise<void> {
    const base64 = await this.readAsBase64(file);
    this.facade.uploadFile(file, base64)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
  }
}
