# Custom AI Architecture

## 1. Scope

Документ фиксирует текущую архитектуру проекта после перехода на:

- мульти-бот режим Telegram,
- изоляцию контекстов по scope,
- purpose-driven поведение LLM,
- Angular UI (standalone + RxJS facade).

Цель: единая инженерная точка правды по слоям, контрактам и потокам данных.

## 2. High-Level Components

Система состоит из 3 основных зон:

1. API/Backend (Node.js + Express, TypeScript)
2. Telegram Runtime (multi-bot polling + scoped storage)
3. Web UI (Angular standalone app)

Общая логика модели вынесена в core-слой:

- провайдеры LLM,
- форматирование сообщений,
- контекст/память/текстовые хранилища,
- медиа-обработка (PDF/OCR),
- вспомогательные сервисы поиска/загрузок.

## 3. Runtime Modes

### 3.1 Web

- Сервер стартует из `src/server.ts`.
- Express приложение создается в `src/apps/web/createApp.ts`.
- API роуты регистрируются через `src/apps/web/routes/apiRoutes.ts`.
- UI отдается из Angular build (`ui-angular/dist/ui-angular/browser`) с fallback на legacy страницу `chat.html`.

### 3.2 Telegram

- Боты стартуют из `src/bot.ts`.
- Оркестратор запускает все инстансы, описанные в `bots.config.json`.
- Каждый бот получает собственный scope и собственные файловые store.

## 4. Multi-Bot Telegram Architecture

### 4.1 Конфигурация

Источник конфигурации: `bots.config.json`.

Для каждого бота задаются:

- `id`
- `purpose`
- `token` или `tokenEnv`
- `allowedUsers`
- `contextWindow`
- `timeout`
- `defaultSearchCountry`
- `llm` (engine/maxTokens/timeout)

### 4.2 Scope and Isolation

Scope ключ:

`<botId>__<purpose>`

Для каждого scope создаются отдельные файлы:

- `.runtime/bots/<scope>/context.json`
- `.runtime/bots/<scope>/textstore.json`
- `.runtime/bots/<scope>/memorystore.json`

Это исключает смешивание данных между ботами и ролями.

### 4.3 Message Handling

Telegram handler:

- проверяет ACL (`allowedUsers`),
- обрабатывает команды,
- обрабатывает PDF/изображения,
- маршрутизирует LLM вызовы,
- пишет результат в scoped context.

Кеши в памяти ключуются через scope-aware ключ, а не только по userId.

## 5. Purpose-Driven Prompting

Назначение (`purpose`) влияет на системные инструкции.

Базовые режимы:

- `assistant`
- `support`
- `analysis`

Поведение:

- система добавляет правила режима в system prompt,
- fallback для неизвестных purpose -> `assistant`.

## 6. Web API Architecture

### 6.1 Endpoints

Основные endpoint'ы:

- `GET /models`
- `POST /chat`
- `POST /upload`
- `GET /files/:textStoreId`
- `GET /context`
- `POST /clear`

### 6.2 Purpose Selection in Web

Purpose вычисляется по приоритету:

1. `body.purpose`
2. `query.purpose`
3. header `x-customai-purpose`
4. server default

Веб-данные также изолируются через scope (`web__<purpose>`).

## 7. Angular UI Architecture

UI вынесен в отдельный модуль `ui-angular`.

### 7.1 Принципы

- standalone components,
- typed entities,
- отдельный API service слой,
- RxJS facade для состояния и orchestration,
- минимальный root shell + feature routing.

### 7.2 Текущая структура

- `src/app/entities/` — интерфейсы и модели
- `src/app/core/services/` — HTTP API слой
- `src/app/features/chat/` — feature module (component + facade + styles)
- `src/app/app.routes.ts` — root route mapping
- `src/app/app.ts` — shell с router-outlet

## 8. Data Layer

### 8.1 Context Store

Назначение:

- журнал диалога,
- mission/traits,
- восстановление контекста между сообщениями.

### 8.2 Memory Store

Назначение:

- долговременные записи,
- инжекция memory-контекста в промпт (Telegram).

### 8.3 Text Store

Назначение:

- хранение распознанных/извлеченных текстов из файлов,
- последующая обработка загруженного контента по пользовательской задаче.

## 9. LLM Provider Layer

Провайдеры регистрируются в core registry и выбираются по `engine`.

Поддерживаются:

- Mistral
- OpenAI-compatible
- Anthropic
- Ollama

Выбор может быть:

- global (через env defaults),
- per-bot (через `bots.config.json` -> `llm`).

## 10. Build and Run Scripts

Root scripts:

- `start` — backend web server
- `start:bot` — Telegram bots runtime
- `start:app:bot` — единый запуск (UI build + web + bot)
- `ui:dev` — Angular dev server c proxy на backend API
- `ui:build` — Angular production build
- `pm2:start` — запуск web+bot через PM2 ecosystem
- `pm2:restart` — перезапуск процессов PM2 ecosystem
- `typecheck` — TS type check

## 11. Known Operational Notes

1. Для Telegram обязателен валидный токен в `token`/`tokenEnv`.
2. Для purpose-изоляции в web запросах нужно передавать purpose там, где требуется отдельный контекст.
3. Angular dev server (`ui:dev`) и backend — разные процессы, но API маршруты идут через proxy (`ui-angular/proxy.conf.json`).
4. Для production runtime добавлен `ecosystem.config.js` (PM2-managed процессы `customai-web` и `customai-bot`).

## 12. Roadmap (Recommended)

1. Добавить e2e smoke тесты (web + bot startup).
2. Добавить unit-тесты на config validation и scope isolation.
3. Ввести централизованный error contract для API (единый формат ошибок).
4. Добавить observability: request-id, structured logs, health endpoints.
5. Добавить PM2 deploy checklist (secrets, logs rotation, zero-downtime restart policy).
