/**
 * RAG smoke demo: ingest a tiny document, then ask two questions —
 * one the document can answer, one it cannot.
 *
 * Needs an embedding endpoint and an LLM engine in .env, e.g. local Ollama:
 *   EMBEDDING_BASE_URL=http://localhost:11434/v1
 *   EMBEDDING_MODEL=nomic-embed-text
 *   EMBEDDING_API_KEY=ollama
 * or a hosted key:
 *   OPENAI_API_KEY=...            (embeddings + optionally the LLM)
 *
 * Run: npm run rag:demo
 */
import dotenv from 'dotenv';
import { createLLMClient } from '../src/core/llmClient';
import { createOpenAICompatibleEmbedder } from '../src/core/rag/embedder';
import { createRagService } from '../src/core/rag/ragService';
import { createJsonRagStore } from '../src/core/rag/store';

dotenv.config({ override: true });

const DOCUMENT = `
CustomAI operations notes.

Restarting services: to restart the worker, stop the bot process first,
then start it again and watch the logs for the "ready" line. The web app
restarts independently and does not drop Telegram sessions.

Backups: the JSON stores in .runtime are backed up every night at 03:00.
A backup is kept for fourteen days. Restoring means copying the file back
while the process is stopped.

Rate limits: the API allows 120 requests per minute per IP, and the
expensive endpoints (chat, upload, RAG) allow 20 per minute.
`.trim();

async function main(): Promise<void> {
  const client = createLLMClient({});
  const service = createRagService({
    embedder: createOpenAICompatibleEmbedder(),
    store: createJsonRagStore(process.env.RAG_STORE_FILE || '.runtime/rag-store.json'),
    llm: (messages) => client.callLLM(messages)
  });

  const ingested = await service.ingestDocument('ops-notes-demo', DOCUMENT);
  console.log(`Ingested "${ingested.source}": ${ingested.chunks} chunk(s). Stats:`, service.stats());

  for (const question of [
    'How long are backups kept, and when do they run?',
    'What is the capital of France?'
  ]) {
    const result = await service.ask(question);
    console.log(`\nQ: ${question}`);
    console.log(`A: ${result.answer}`);
    console.log('Citations:', result.citations);
  }
}

main().catch((err) => {
  console.error('RAG demo failed:', err instanceof Error ? err.message : err);
  console.error('Check EMBEDDING_* and LLM engine settings in .env (see docs/RAG-explained.md).');
  process.exit(1);
});
