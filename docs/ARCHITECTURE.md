# Architecture

```mermaid
flowchart LR
  subgraph Clients
    UI[Angular UI<br/>chat + admin]
    TG[Telegram users]
  end
  UI -->|HTTP| WEB[Express API<br/>src/apps/web]
  TG -->|long polling| BOT[Multi-bot runtime<br/>src/apps/telegram]
  WEB --> CORE
  BOT --> CORE
  subgraph CORE[src/core - transport-agnostic]
    MSG[messages.ts<br/>context window]
    LLM[llmClient.ts<br/>fallback chain]
    ST[JSON stores<br/>context / text / memory]
    MED[media.ts<br/>PDF render + OCR]
    SRCH[search.ts<br/>Brave + 24h cache]
  end
  CORE --> PARS[src/parsers<br/>YouTube / web / OG / PDF / DOCX]
  LLM --> P[(Mistral · OpenAI-compatible · Anthropic · Ollama)]
```

## Design decisions

**Two runtimes, one core.** Web and Telegram are composed separately and share only `src/core`, which knows nothing about HTTP or Telegram. This keeps each transport replaceable and the core unit-testable.

**Provider registry + fallback.** Providers implement a single `LLMProvider` contract and self-register in `core/providers/registry.ts`; calling code never branches on a provider name. `createLLMClient` tries the configured engine first, then every other provider that has an API key set. It falls back only on retryable failures (5xx, timeouts, connection errors). 4xx errors (bad key, invalid request) surface immediately instead of being masked. Ollama is never an automatic fallback. See `test/llmClient.test.ts`.

**Input pre-processing before the LLM.** `parsers/detector.ts` routes user text: a YouTube URL is turned into a transcript, a URL with a "read/summarize" intent into a Readability-extracted article, any other URL into an OpenGraph preview; uploads go through PDF/DOCX parsers or OCR. The model receives compact, relevant text instead of raw links.

**Token budget discipline.** All prompt strings live in `config/prompts.ts`. Text is capped with `trim(text, BUDGET.X)` rather than ad-hoc slicing, and the context window is a single setting (`CONTEXT_WINDOW`).

**Scoped storage.** State is plain JSON, isolated per `<botId>__<purpose>` scope under `.runtime/bots/` (`runtimeScope.ts`). A web request's purpose is resolved from body, query, header, env, then default. The store layer is the only code that touches those files.

**Roles and per-user prompting.** `bots.config.json` defines bots, users (`superuser` / `user`), enabled modules (`search`, `ocr`, `geo`) and optional per-user mission, traits and system prompts, merged into the system prompt at request time. The admin UI edits this file.

**OCR pipeline.** PDF pages are rendered to images (Python helper first, `pdf2pic` as fallback), then recognised with tesseract.js (`rus+eng+pol`).
