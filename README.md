# CustomAI

[![CI](https://github.com/andreaskovalski/customai/actions/workflows/ci.yml/badge.svg)](https://github.com/andreaskovalski/customai/actions/workflows/ci.yml)

A provider-agnostic LLM assistant platform in TypeScript. One transport-agnostic core powers two runtimes: a **web app** (Express API + Angular 20 UI with an admin panel) and a **multi-bot Telegram runtime** with role-based access, per-user prompt profiles, web search, OCR and document understanding.

## Highlights

- **Multi-provider LLM layer with automatic failover.** Mistral, OpenAI-compatible endpoints, Anthropic and Ollama behind one `LLMProvider` interface. If the primary engine returns 429 or 5xx, or times out, the request falls through to any other provider with a configured key; other client errors (4xx) are surfaced, not masked.
- **Smart input pre-processing.** YouTube links become transcripts, "summarize this link" requests fetch and clean the full article (Readability), other links produce an OpenGraph preview, and PDF/DOCX uploads are parsed before the model sees them.
- **OCR for photos and scanned PDFs** (tesseract.js, Russian / English / Polish), with PDF page rendering.
- **Web search** through Brave Search with a 24h cache and country biasing.
- **Multi-bot Telegram runtime.** Many bots from one JSON config, each with its own users, roles (`superuser` / `user`), modules, LLM engine and isolated storage.
- **Admin UI** (Angular, standalone components, RxJS): manage bots, users, roles and prompt profiles, and test each LLM engine from the browser.
- **Token-budget discipline.** Central prompt registry, capped context window and per-prompt character budgets keep requests small and cheap.

## Architecture

```mermaid
flowchart LR
  UI[Angular UI] -->|HTTP| WEB[Express API]
  TG[Telegram] -->|polling| BOT[Bot runtime]
  WEB --> CORE[Core: messages · LLM client · stores · OCR · search]
  BOT --> CORE
  CORE --> PARS[Parsers: YouTube · web · OG · PDF · DOCX]
  CORE --> LLM[(Mistral · OpenAI · Anthropic · Ollama)]
```

Details and design decisions: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Tech stack

TypeScript · Node.js · Express · Angular 20 · RxJS · node-telegram-bot-api · tesseract.js · Mozilla Readability / jsdom / cheerio · pm2 · GitHub Actions

## Quick start

```bash
git clone https://github.com/andreaskovalski/customai.git && cd customai
npm install && npm --prefix ui-angular install

cp .env.example .env                              # add at least one provider key
cp bots.config.example.json bots.config.json      # only needed for Telegram / admin UI

npm run ui:build                                  # build the Angular UI
npm start                                         # web app on http://localhost:3000
npm run start:bot                                 # Telegram bots (needs TELEGRAM_BOT_TOKEN)
```

Development: `npm start` plus `npm run ui:dev` (Angular dev server proxying the API).
Production: `npm run pm2:start`.

## Configuration

| Variable | Purpose |
| --- | --- |
| `LLM_ENGINE` | Primary engine: `mistral`, `openai`, `anthropic`, `ollama` |
| `MISTRAL_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY` | Provider keys; every provider with a key joins the fallback chain |
| `OPENAI_BASE_URL` | Any OpenAI-compatible endpoint |
| `BRAVE_API_KEY` | Web search |
| `ADMIN_TOKEN` | Bearer token required by the whole API (`/admin/*`, `/chat`, uploads). Mandatory for non-local access |
| `HOST` | Bind address, default `127.0.0.1` |
| `CONTEXT_WINDOW`, `MAX_TOKENS`, `LLM_TIMEOUT_MS` | Context and generation limits |

Per-bot settings (users, roles, modules, engine, prompts) live in `bots.config.json`; see [bots.config.example.json](bots.config.example.json).

## Security

- The API is token-protected (`ADMIN_TOKEN`); without a token only direct loopback connections are accepted. The Angular UI asks for the token on first `401`.
- No CORS headers: the UI and API share an origin.
- Server binds to `127.0.0.1` by default; publish it through a reverse proxy.
- URL fetching (page summaries, OpenGraph) is SSRF-guarded: only http(s), connections to private/loopback/link-local addresses are refused at connect time, redirects are limited and re-checked.
- `purpose` and storage scope keys are validated, so they cannot escape `.runtime/`.
- Rate limiting on the API, stricter on `/chat`, `/upload` and `/admin/llm/test`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run typecheck` | Strict TypeScript check |
| `npm test` | Unit tests (`node:test` via tsx): provider fallback, context building, input routing |
| `npm --prefix ui-angular test` | Angular unit tests |
| `npm run build` | Compile backend to `dist/` |

## Project layout

```
src/
  core/        LLM client + providers, message building, JSON stores, OCR, search
  parsers/     YouTube, web (Readability), OpenGraph, PDF, DOCX; input router
  apps/web/    Express app, API + admin routes
  apps/telegram/  multi-bot runtime, permissions, handlers
  config/      prompt templates and budgets
ui-angular/    Angular chat and admin UI
test/          backend unit tests
```

## License

MIT
