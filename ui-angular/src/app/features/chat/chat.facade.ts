import { Injectable } from '@angular/core';
import { BehaviorSubject, EMPTY, Observable, combineLatest, of } from 'rxjs';
import { catchError, finalize, map, switchMap, tap } from 'rxjs/operators';
import { ChatApiService } from '../../core/services/chat-api.service';
import { ActiveUserProfile, ChatMessage, ContextLogEntry, ModelOption, UploadState } from '../../entities/chat.models';

@Injectable({ providedIn: 'root' })
export class ChatFacade {
  private readonly messagesSubject = new BehaviorSubject<ChatMessage[]>([]);
  private readonly modelsSubject = new BehaviorSubject<ModelOption[]>([]);
  private readonly selectedEngineSubject = new BehaviorSubject<string>('');
  private readonly selectedPurposeSubject = new BehaviorSubject<string>('assistant');
  private readonly userProfilesSubject = new BehaviorSubject<ActiveUserProfile[]>([]);
  private readonly selectedProfileKeySubject = new BehaviorSubject<string>('');
  private readonly activeUploadSubject = new BehaviorSubject<UploadState | null>(null);
  private readonly busySubject = new BehaviorSubject<boolean>(false);

  readonly messages$ = this.messagesSubject.asObservable();
  readonly models$ = this.modelsSubject.asObservable();
  readonly selectedEngine$ = this.selectedEngineSubject.asObservable();
  readonly selectedPurpose$ = this.selectedPurposeSubject.asObservable();
  readonly userProfiles$ = this.userProfilesSubject.asObservable();
  readonly selectedProfileKey$ = this.selectedProfileKeySubject.asObservable();
  readonly activeUpload$ = this.activeUploadSubject.asObservable();
  readonly busy$ = this.busySubject.asObservable();

  readonly vm$ = combineLatest({
    messages: this.messages$,
    models: this.models$,
    selectedEngine: this.selectedEngine$,
    selectedPurpose: this.selectedPurpose$,
    userProfiles: this.userProfiles$,
    selectedProfileKey: this.selectedProfileKey$,
    activeUpload: this.activeUpload$,
    isBusy: this.busy$
  });

  constructor(private readonly api: ChatApiService) {}

  init(): Observable<void> {
    this.busySubject.next(true);
    return this.api.getModels().pipe(
      tap((data) => {
        const models = Array.isArray(data?.models) ? data.models : [];
        const profiles = Array.isArray(data?.profiles) ? data.profiles : [];
        this.modelsSubject.next(models);
        this.userProfilesSubject.next(profiles);
        this.selectedEngineSubject.next(data?.defaultEngine || models[0]?.engine || '');

        if (data?.defaultProfile?.botId && Number.isInteger(Number(data.defaultProfile.userId))) {
          const key = this.makeProfileKey(String(data.defaultProfile.botId), Number(data.defaultProfile.userId));
          this.selectedProfileKeySubject.next(key);
        } else {
          const first = profiles[0];
          this.selectedProfileKeySubject.next(first ? this.makeProfileKey(first.botId, first.userId) : '');
        }
      }),
      switchMap(() => this.reloadContext()),
      map(() => void 0),
      catchError(() => {
        this.appendMessage('assistant', 'Failed to load the model list.');
        return of(void 0);
      }),
      finalize(() => this.busySubject.next(false))
    );
  }

  setEngine(engine: string): void {
    this.selectedEngineSubject.next(engine);
  }

  setPurpose(purpose: string): Observable<void> {
    this.selectedPurposeSubject.next((purpose || 'assistant').trim().toLowerCase());
    this.activeUploadSubject.next(null);
    return this.reloadContext();
  }

  setActiveProfile(profileKey: string): void {
    this.selectedProfileKeySubject.next(profileKey || '');
  }

  clearContext(): Observable<void> {
    const purpose = this.selectedPurposeSubject.value;
    this.busySubject.next(true);
    return this.api.clearContext(purpose).pipe(
      tap(() => {
        this.messagesSubject.next([]);
        this.appendMessage('assistant', 'Context cleared.');
      }),
      map(() => void 0),
      catchError(() => {
        this.appendMessage('assistant', 'Failed to clear the context.');
        return of(void 0);
      }),
      finalize(() => this.busySubject.next(false))
    );
  }

  uploadFile(file: File, base64: string): Observable<void> {
    const purpose = this.selectedPurposeSubject.value;
    this.busySubject.next(true);
    return this.api.uploadFile({
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      contentBase64: base64,
      purpose
    }).pipe(
      tap((data) => {
        if (!data?.ok) {
          throw new Error(data?.error || 'Upload failed');
        }
        this.activeUploadSubject.next({
          textStoreId: data.textStoreId,
          fileName: data.fileName,
          chars: data.chars
        });
        this.appendMessage('assistant', `File uploaded: ${data.fileName}. Write a task.`);
      }),
      map(() => void 0),
      catchError(() => {
        this.appendMessage('assistant', 'Failed to upload the file.');
        return of(void 0);
      }),
      finalize(() => this.busySubject.next(false))
    );
  }

  sendMessage(text: string): Observable<void> {
    const message = text.trim();
    if (!message || this.busySubject.value) return EMPTY;

    this.appendMessage('user', message);
    this.busySubject.next(true);

    const payload = {
      message,
      engine: this.selectedEngineSubject.value,
      purpose: this.selectedPurposeSubject.value,
      textStoreId: this.activeUploadSubject.value?.textStoreId,
      activeBotId: this.getSelectedProfile()?.botId,
      activeUserId: this.getSelectedProfile()?.userId
    };

    return this.api.sendMessage(payload).pipe(
      tap((data) => {
        if (data?.response) {
          this.appendMessage('assistant', data.response);
        } else {
          this.appendMessage('assistant', 'Error: ' + (data?.error || 'Unknown error'));
        }
      }),
      map(() => void 0),
      catchError(() => {
        this.appendMessage('assistant', 'Network error.');
        return of(void 0);
      }),
      finalize(() => this.busySubject.next(false))
    );
  }

  removeUpload(): void {
    this.activeUploadSubject.next(null);
  }

  private reloadContext(): Observable<void> {
    const purpose = this.selectedPurposeSubject.value;
    return this.api.getContext(purpose).pipe(
      tap((data) => {
        const nextMessages: ChatMessage[] = [];
        const logs = Array.isArray(data?.logs) ? data.logs : [];
        for (const item of logs) {
          this.pushFromLog(nextMessages, item);
        }
        this.messagesSubject.next(nextMessages);
      }),
      map(() => void 0),
      catchError(() => {
        this.messagesSubject.next([]);
        return of(void 0);
      })
    );
  }

  private pushFromLog(target: ChatMessage[], item: ContextLogEntry): void {
    const time = item.time || Date.now();
    if (item.role === 'user' && item.message) {
      target.push({ role: 'user', text: item.message, time });
    }
    if (item.response) {
      target.push({ role: 'assistant', text: item.response, time });
    }
  }

  private appendMessage(role: 'user' | 'assistant', text: string): void {
    const next = [...this.messagesSubject.value, { role, text, time: Date.now() }];
    this.messagesSubject.next(next);
  }

  private makeProfileKey(botId: string, userId: number): string {
    return `${botId}:${userId}`;
  }

  private getSelectedProfile(): ActiveUserProfile | null {
    const key = this.selectedProfileKeySubject.value;
    if (!key) return null;
    return this.userProfilesSubject.value.find((p) => this.makeProfileKey(p.botId, p.userId) === key) || null;
  }
}
