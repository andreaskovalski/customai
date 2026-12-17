import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminFacade } from './admin.facade';
import { AdminApiService } from '../../core/services/admin-api.service';
import { BotConfig, BotUser, SaveBotPayload, UserRole } from '../../entities/admin.models';

interface BotForm {
  id: string;
  purpose: string;
  tokenEnv: string;
  contextWindow: number;
  timeout: number;
  defaultSearchCountry: string;
  llmEngine: string;
  llmMaxTokens: number;
  llmTimeout: number;
}

interface UserForm {
  id: string;
  role: UserRole;
  alias: string;
}

@Component({
  selector: 'app-admin-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  providers: [AdminFacade, AdminApiService],
  templateUrl: './admin-page.component.html',
  styleUrl: './admin-page.component.scss'
})
export class AdminPageComponent implements OnInit {
  readonly facade = inject(AdminFacade);

  readonly bots = this.facade.bots;
  readonly loading = this.facade.loading;
  readonly error = this.facade.error;
  readonly llmTestResult = this.facade.llmTestResult;
  readonly llmTesting = this.facade.llmTesting;
  readonly availableEngines = this.facade.availableEngines;

  selectedTestEngine = '';

  expandedBotId: string | null = null;

  showBotForm = false;
  editingBotId: string | null = null;
  botForm: BotForm = this.emptyBotForm();

  userForms: Record<string, UserForm> = {};
  userPromptDrafts: Record<string, string> = {};
  userAliasDrafts: Record<string, string> = {};

  constructor() {}

  ngOnInit(): void {
    this.facade.load();
  }

  // ── Bot expand/collapse ──────────────────────────────────────────────────

  toggleBot(botId: string): void {
    this.expandedBotId = this.expandedBotId === botId ? null : botId;
  }

  isExpanded(botId: string): boolean {
    return this.expandedBotId === botId;
  }

  // ── Bot form ─────────────────────────────────────────────────────────────

  openAddBot(): void {
    this.editingBotId = null;
    this.botForm = this.emptyBotForm();
    this.showBotForm = true;
  }

  openEditBot(bot: BotConfig): void {
    this.editingBotId = bot.id;
    this.botForm = {
      id: bot.id,
      purpose: bot.purpose,
      tokenEnv: bot.tokenEnv ?? '',
      contextWindow: bot.contextWindow,
      timeout: bot.timeout,
      defaultSearchCountry: bot.defaultSearchCountry,
      llmEngine: bot.llm.engine,
      llmMaxTokens: bot.llm.maxTokens,
      llmTimeout: bot.llm.timeout
    };
    this.showBotForm = true;
  }

  cancelBotForm(): void {
    this.showBotForm = false;
    this.editingBotId = null;
  }

  submitBotForm(): void {
    const id = this.botForm.id.trim();
    if (!id) return;
    const existing = this.bots().find((b) => b.id === id);
    const payload: SaveBotPayload = {
      id,
      purpose: this.botForm.purpose || 'assistant',
      tokenEnv: this.botForm.tokenEnv || undefined,
      contextWindow: this.botForm.contextWindow,
      timeout: this.botForm.timeout,
      defaultSearchCountry: this.botForm.defaultSearchCountry || 'PL',
      llm: {
        engine: this.botForm.llmEngine || 'mistral',
        maxTokens: this.botForm.llmMaxTokens,
        timeout: this.botForm.llmTimeout
      },
      users: existing?.users ?? []
    };
    this.facade.saveBot(payload);
    this.showBotForm = false;
    this.editingBotId = null;
  }

  confirmDeleteBot(bot: BotConfig): void {
    if (!confirm(`Удалить бота «${bot.id}»? Это действие необратимо.`)) return;
    this.facade.deleteBot(bot.id);
    if (this.expandedBotId === bot.id) this.expandedBotId = null;
  }

  // ── User form ─────────────────────────────────────────────────────────────

  getUserForm(botId: string): UserForm {
    if (!this.userForms[botId]) {
      this.userForms[botId] = { id: '', role: 'user', alias: '' };
    }
    return this.userForms[botId];
  }

  submitUserForm(botId: string): void {
    const form = this.getUserForm(botId);
    const userId = Number(form.id);
    if (!Number.isInteger(userId) || userId <= 0) return;
    this.facade.saveUser(botId, {
      id: userId,
      role: form.role,
      alias: form.alias.trim() || undefined
    });
    form.id = '';
    form.role = 'user';
    form.alias = '';
  }

  toggleRole(botId: string, user: BotUser): void {
    this.facade.toggleUserRole(botId, user);
  }

  getUserPromptDraft(botId: string, user: BotUser): string {
    const key = this.userPromptKey(botId, user.id);
    if (!(key in this.userPromptDrafts)) {
      this.userPromptDrafts[key] = user.prompt || '';
    }
    return this.userPromptDrafts[key];
  }

  setUserPromptDraft(botId: string, userId: number, value: string): void {
    this.userPromptDrafts[this.userPromptKey(botId, userId)] = value;
  }

  getUserAliasDraft(botId: string, user: BotUser): string {
    const key = this.userAliasKey(botId, user.id);
    if (!(key in this.userAliasDrafts)) {
      this.userAliasDrafts[key] = user.alias || '';
    }
    return this.userAliasDrafts[key];
  }

  setUserAliasDraft(botId: string, userId: number, value: string): void {
    this.userAliasDrafts[this.userAliasKey(botId, userId)] = value;
  }

  saveUserAlias(botId: string, user: BotUser): void {
    const alias = this.getUserAliasDraft(botId, user).trim();
    this.facade.saveUser(botId, {
      id: user.id,
      role: user.role,
      alias: alias || undefined,
      prompt: user.prompt || ''
    });
  }

  saveUserPrompt(botId: string, user: BotUser): void {
    const prompt = this.getUserPromptDraft(botId, user).trim();
    this.facade.saveUser(botId, {
      id: user.id,
      role: user.role,
      prompt
    });
  }

  confirmDeleteUser(botId: string, user: BotUser): void {
    if (!confirm(`Удалить юзера ${user.id} из бота «${botId}»?`)) return;
    this.facade.deleteUser(botId, user.id);
  }

  roleLabel(role: UserRole): string {
    return role === 'superuser' ? 'Суперюзер' : 'Юзер';
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  private emptyBotForm(): BotForm {
    return {
      id: '',
      purpose: 'assistant',
      tokenEnv: '',
      contextWindow: 8,
      timeout: 20000,
      defaultSearchCountry: 'PL',
      llmEngine: 'mistral',
      llmMaxTokens: 500,
      llmTimeout: 20000
    };
  }

  private userPromptKey(botId: string, userId: number): string {
    return `${botId}:${userId}`;
  }

  private userAliasKey(botId: string, userId: number): string {
    return `${botId}:${userId}:alias`;
  }

  trackByBotId(_: number, bot: BotConfig): string { return bot.id; }
  trackByUserId(_: number, user: BotUser): number { return user.id; }
}
