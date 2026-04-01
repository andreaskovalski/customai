import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AdminConfig, BotConfig, BotUser, SaveBotPayload, SaveUserPayload } from '../../entities/admin.models';

@Injectable({ providedIn: 'root' })
export class AdminApiService {
  constructor(private readonly http: HttpClient) {}

  getConfig(): Observable<AdminConfig> {
    return this.http.get<AdminConfig>('/admin/config');
  }

  saveBot(payload: SaveBotPayload): Observable<{ ok: boolean; bot: BotConfig }> {
    return this.http.post<{ ok: boolean; bot: BotConfig }>('/admin/bots', payload);
  }

  deleteBot(botId: string): Observable<{ ok: boolean }> {
    return this.http.delete<{ ok: boolean }>(`/admin/bots/${botId}`);
  }

  saveUser(botId: string, payload: SaveUserPayload): Observable<{ ok: boolean; users: BotUser[] }> {
    return this.http.post<{ ok: boolean; users: BotUser[] }>(`/admin/bots/${botId}/users`, payload);
  }

  deleteUser(botId: string, userId: number): Observable<{ ok: boolean; users: BotUser[] }> {
    return this.http.delete<{ ok: boolean; users: BotUser[] }>(`/admin/bots/${botId}/users/${userId}`);
  }
}
