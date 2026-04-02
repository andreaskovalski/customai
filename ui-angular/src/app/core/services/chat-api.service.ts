import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ChatResponse, ContextResponse, ModelsResponse, UploadResponse } from '../../entities/chat.models';

@Injectable({ providedIn: 'root' })
export class ChatApiService {
  constructor(private readonly http: HttpClient) {}

  getModels(): Observable<ModelsResponse> {
    return this.http.get<ModelsResponse>('/models');
  }

  getContext(purpose: string): Observable<ContextResponse> {
    const params = new HttpParams().set('purpose', purpose);
    return this.http.get<ContextResponse>('/context', { params });
  }

  clearContext(purpose: string): Observable<unknown> {
    const params = new HttpParams().set('purpose', purpose);
    return this.http.post('/clear', {}, { params });
  }

  uploadFile(payload: {
    fileName: string;
    mimeType: string;
    contentBase64: string;
    purpose: string;
  }): Observable<UploadResponse> {
    return this.http.post<UploadResponse>('/upload', payload);
  }

  sendMessage(payload: {
    message: string;
    engine: string;
    purpose: string;
    textStoreId?: string;
    activeBotId?: string;
    activeUserId?: number;
  }): Observable<ChatResponse> {
    return this.http.post<ChatResponse>('/chat', payload);
  }
}
