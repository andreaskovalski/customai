/**
 * RAG evaluation: run the questions from eval/rag-gold.json and show which
 * step failed, retrieval or generation.
 *
 *   npm run rag:eval                 real embeddings and LLM from .env (paid if hosted)
 *   npm run rag:eval -- --offline    retrieval only, with the word-overlap test embedder
 *
 * --offline checks the tool, not the quality: the test embedder compares
 * words, not meaning. Uses a temporary store, never the real knowledge base.
 */
import dotenv from 'dotenv';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { createLLMClient } from '../src/core/llmClient';
import { createHashingEmbedderForTests, createOpenAICompatibleEmbedder } from '../src/core/rag/embedder';
import { EvalSet, runEval } from '../src/core/rag/eval';
import { createRagService } from '../src/core/rag/ragService';
import { createJsonRagStore } from '../src/core/rag/store';

dotenv.config({ override: true });

async function main(): Promise<void> {
  const offline = process.argv.includes('--offline');
  const set = JSON.parse(fs.readFileSync(path.join(__dirname, '../eval/rag-gold.json'), 'utf-8')) as EvalSet;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'customai-rag-eval-'));

  try {
    const embedder = offline ? createHashingEmbedderForTests() : createOpenAICompatibleEmbedder();
    const client = offline ? null : createLLMClient({});
    const topK = Number(process.env.RAG_TOP_K || 4);
    const threshold = Number(process.env.RAG_THRESHOLD || 0.2);
    const service = createRagService({
      embedder,
      store: createJsonRagStore(path.join(dir, 'store.json')),
      llm: async (messages) => (client ? client.callLLM(messages) : ''),
      topK,
      threshold
    });
    for (const doc of set.documents) await service.ingestDocument(doc.source, doc.text);

    const report = await runEval(set, (question) => service.ask(question));
    console.log(`Embedder: ${embedder.name}, topK ${topK}, threshold ${threshold}`);
    for (const row of report.rows) {
      if (offline && row.retrieved === null && row.outcome !== 'error') continue;
      const label = offline && row.retrieved ? 'found' : row.outcome;
      console.log(`${label.padEnd(14)} ${row.id}${label === 'found' || !row.detail ? '' : `  (${row.detail})`}`);
    }
    console.log(`Right chunk retrieved: ${report.retrievalHits}/${report.answerable}`);
    if (offline) {
      console.log('Answers were not checked (--offline).');
      if (report.rows.some((row) => row.outcome === 'error')) process.exitCode = 1;
    } else {
      console.log(`Passed: ${report.passed}/${report.total}`);
      if (report.passed < report.total) process.exitCode = 1;
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('RAG evaluation failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
