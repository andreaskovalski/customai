import { Injectable, signal, computed } from '@angular/core';
import { AdminApiService } from '../../core/services/admin-api.service';
import { BotConfig, BotUser, LlmTestEngineInfo, LlmTestResult, SaveBotPayload, SaveUserPayload, UserRole } from '../../entities/admin.models';

@Injectable()
export class AdminFacade {
  readonly bots = signal<BotConfig[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  readonly botCount = computed(() => this.bots().length);
  readonly llmTestResult = signal<LlmTestResult | null>(null);
  readonly llmTesting = signal(false);
  readonly availableEngines = signal<LlmTestEngineInfo[]>([]);

  constructor(private readonly api: AdminApiService) {}

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.getConfig().subscribe({
      next: (cfg) => {
        this.bots.set(cfg.bots);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err?.message ?? 'Ошибка загрузки конфига');
        this.loading.set(false);
      }
    });
    this.api.getEngines().subscribe({
      next: ({ engines }) => this.availableEngines.set(engines),
      error: () => {}
    });
  }

  saveBot(payload: SaveBotPayload): void {
    this.loading.set(true);
    this.api.saveBot(payload).subscribe({
      next: ({ bot }) => {
        this.bots.update((list) => {
          const idx = list.findIndex((b) => b.id === bot.id);
          if (idx >= 0) {
            const copy = [...list];
            copy[idx] = bot;
            return copy;
          }
          return [...list, bot];
        });
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err?.error?.error ?? err?.message ?? 'Ошибка сохранения бота');
        this.loading.set(false);
      }
    });
  }

  deleteBot(botId: string): void {
    this.loading.set(true);
    this.api.deleteBot(botId).subscribe({
      next: () => {
        this.bots.update((list) => list.filter((b) => b.id !== botId));
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err?.error?.error ?? err?.message ?? 'Ошибка удаления бота');
        this.loading.set(false);
      }
    });
  }

  saveUser(botId: string, payload: SaveUserPayload): void {
    this.loading.set(true);
    this.api.saveUser(botId, payload).subscribe({
      next: ({ users }) => {
        this.bots.update((list) =>
          list.map((b) => b.id === botId ? { ...b, users } : b)
        );
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err?.error?.error ?? err?.message ?? 'Ошибка сохранения юзера');
        this.loading.set(false);
      }
    });
  }

  deleteUser(botId: string, userId: number): void {
    this.loading.set(true);
    this.api.deleteUser(botId, userId).subscribe({
      next: ({ users }) => {
        this.bots.update((list) =>
          list.map((b) => b.id === botId ? { ...b, users } : b)
        );
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err?.error?.error ?? err?.message ?? 'Ошибка удаления юзера');
        this.loading.set(false);
      }
    });
  }

  toggleUserRole(botId: string, user: BotUser): void {
    const newRole: UserRole = user.role === 'superuser' ? 'user' : 'superuser';
    this.saveUser(botId, { id: user.id, role: newRole, prompt: user.prompt || '' });
  }

  clearError(): void {
    this.error.set(null);
  }

  testLlm(engine?: string): void {
    this.llmTesting.set(true);
    this.llmTestResult.set(null);
    this.api.testLlm(engine).subscribe({
      next: (result) => {
        this.llmTestResult.set(result);
        if (result.configuredEngines?.length) {
          this.availableEngines.set(result.configuredEngines);
        }
        this.llmTesting.set(false);
      },
      error: (err) => {
        this.llmTestResult.set({ ok: false, requestedEngine: engine ?? '', latencyMs: 0, configuredEngines: [], error: err?.error?.error ?? err?.message ?? 'Request failed' });
        this.llmTesting.set(false);
      }
    });
  }
}
