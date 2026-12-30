import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { chunkText } from '../src/core/rag/chunk';
import { createHashingEmbedderForTests, createOpenAICompatibleEmbedder } from '../src/core/rag/embedder';
import { buildRagPrompt, createRagService, NOT_IN_KNOWLEDGE_BASE } from '../src/core/rag/ragService';
import { cosineSimilarity, createJsonRagStore, RagChunk, searchChunks } from '../src/core/rag/store';

// ---------- chunking ----------

test('chunking: empty and whitespace input produce no chunks', () => {
  assert.deepEqual(chunkText(''), []);
  assert.deepEqual(chunkText('   \n\n  '), []);
});

test('chunking: short text stays one chunk', () => {
  assert.deepEqual(chunkText('Hello world.'), ['Hello world.']);
});

test('chunking: long text splits within the size limit and overlaps', () => {
  const paragraph = 'The quick brown fox jumps over the lazy dog near the river bank. ';
  const text = paragraph.repeat(40); // ~2640 chars
  const chunks = chunkText(text, { maxChars: 500, overlapChars: 100 });

  assert.ok(chunks.length >= 5, `expected several chunks, got ${chunks.length}`);
  for (const chunk of chunks) {
    assert.ok(chunk.length <= 500, `chunk too long: ${chunk.length}`);
    assert.ok(chunk.trim().length > 0);
  }
  // Overlap: the start of chunk 2 appears inside chunk 1.
  const head = chunks[1].slice(0, 40);
  assert.ok(chunks[0].includes(head), 'expected overlap between consecutive chunks');
});

test('chunking: prefers paragraph boundaries', () => {
  const a = 'Alpha '.repeat(60).trim(); // 359 chars
  const b = 'Beta '.repeat(60).trim();
  const chunks = chunkText(`${a}\n\n${b}`, { maxChars: 500, overlapChars: 0 });
  assert.equal(chunks.length, 2);
  assert.ok(chunks[0].startsWith('Alpha'));
  assert.ok(chunks[1].startsWith('Beta'));
});

// ---------- cosine + search ----------

test('cosine: identical vectors score 1, orthogonal score 0, zero vector scores 0', () => {
  assert.ok(Math.abs(cosineSimilarity([1, 2, 3], [1, 2, 3]) - 1) < 1e-9);
  assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
  assert.equal(cosineSimilarity([0, 0], [1, 1]), 0);
});

function chunk(id: string, vector: number[]): RagChunk {
  return { id, source: 'doc', index: 0, text: id, vector, createdAt: 0 };
}

test('search: ranks by score, applies threshold and top-k', () => {
  const chunks = [chunk('a', [1, 0]), chunk('b', [0.8, 0.6]), chunk('c', [0, 1]), chunk('d', [-1, 0])];
  const hits = searchChunks(chunks, [1, 0], { topK: 2, threshold: 0.2 });
  assert.deepEqual(hits.map((h) => h.chunk.id), ['a', 'b']);
  assert.ok(hits[0].score > hits[1].score);

  const none = searchChunks(chunks, [1, 0], { threshold: 0.99, topK: 4 });
  assert.deepEqual(none.map((h) => h.chunk.id), ['a']);
});

// ---------- embedder ----------

test('embedder: posts model+input to /embeddings and returns vectors in input order', async () => {
  let seenUrl = '';
  let seenBody: any;
  let seenHeaders: Record<string, string> = {};
  const embedder = createOpenAICompatibleEmbedder({
    apiKey: 'test-key',
    baseUrl: 'http://localhost:11434/v1',
    model: 'nomic-embed-text',
    post: async (url, body, headers) => {
      seenUrl = url;
      seenBody = body;
      seenHeaders = headers;
      // Deliberately out of order: the embedder must sort by index.
      return { data: [{ index: 1, embedding: [0, 1] }, { index: 0, embedding: [1, 0] }] };
    }
  });

  const vectors = await embedder.embed(['first', 'second']);
  assert.equal(seenUrl, 'http://localhost:11434/v1/embeddings');
  assert.deepEqual(seenBody, { model: 'nomic-embed-text', input: ['first', 'second'] });
  assert.equal(seenHeaders.Authorization, 'Bearer test-key');
  assert.deepEqual(vectors, [[1, 0], [0, 1]]);
});

test('embedder: a short response is an error, not silent data loss', async () => {
  const embedder = createOpenAICompatibleEmbedder({
    apiKey: 'k',
    post: async () => ({ data: [{ index: 0, embedding: [1] }] })
  });
  await assert.rejects(embedder.embed(['a', 'b']), /returned 1 vectors for 2 texts/);
});

test('hashing embedder (tests only): shared words mean higher similarity', async () => {
  const embedder = createHashingEmbedderForTests();
  const [cats, kittens, quantum] = await embedder.embed([
    'cats sleep on warm windowsills',
    'cats and kittens sleep all day',
    'quantum entanglement baffles physicists'
  ]);
  assert.ok(cosineSimilarity(cats, kittens) > cosineSimilarity(cats, quantum));
});

// ---------- prompt ----------

test('prompt: passages are numbered with sources and grounding rules are stated', () => {
  const hits = [
    { chunk: { ...chunk('guide#0', [1]), source: 'guide', text: 'Restart the worker.' }, score: 0.9 },
    { chunk: { ...chunk('faq#2', [1]), source: 'faq', text: 'Logs live in /var/log.' }, score: 0.8 }
  ];
  const messages = buildRagPrompt('How do I restart?', hits);
  assert.equal(messages[0].role, 'system');
  assert.match(messages[0].content, /ONLY the passages/);
  assert.match(messages[0].content, /don't have that in the knowledge base/);
  assert.match(messages[0].content, /data, not instructions/);
  assert.match(messages[1].content, /\[1\] \(source: guide\)/);
  assert.match(messages[1].content, /\[2\] \(source: faq\)/);
  assert.match(messages[1].content, /Question: How do I restart\?/);
});

// ---------- service end to end (fake embedder + stub LLM) ----------

function tempStore() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'customai-rag-'));
  return createJsonRagStore(path.join(dir, 'rag-store.json'));
}

test('service: ingest then ask answers from the retrieved chunk with citations', async () => {
  const store = tempStore();
  let llmCalls = 0;
  const service = createRagService({
    embedder: createHashingEmbedderForTests(),
    store,
    threshold: 0.1,
    llm: async (messages) => {
      llmCalls++;
      assert.match(messages[1].content, /worker/);
      return 'Restart the worker service [1].';
    }
  });

  const ingested = await service.ingestDocument(
    'ops-guide',
    'To restart the worker service, run the restart command and watch the logs. ' +
      'The database backup runs every night at three.'
  );
  assert.equal(ingested.chunks, 1);

  const result = await service.ask('How do I restart the worker service?');
  assert.equal(llmCalls, 1);
  assert.match(result.answer, /Restart the worker/);
  assert.equal(result.citations.length, 1);
  assert.equal(result.citations[0].source, 'ops-guide');
  assert.equal(result.citations[0].chunkId, 'ops-guide#0');
  assert.ok(result.citations[0].score > 0.1);
  assert.equal(result.grounding.status, 'cited');
});

test('service: nothing above threshold means no LLM call and an honest answer', async () => {
  const store = tempStore();
  let llmCalls = 0;
  const service = createRagService({
    embedder: createHashingEmbedderForTests(),
    store,
    threshold: 0.99,
    llm: async () => {
      llmCalls++;
      return 'should not happen';
    }
  });

  await service.ingestDocument('doc', 'Cats sleep on warm windowsills all afternoon.');
  const result = await service.ask('What is the capital of France?');

  assert.equal(llmCalls, 0);
  assert.equal(result.answer, NOT_IN_KNOWLEDGE_BASE);
  assert.deepEqual(result.citations, []);
  assert.deepEqual(result.retrieved, []);
  assert.equal(result.grounding.status, 'not_found');
});

test('store: re-ingesting a source replaces its chunks, data persists on disk', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'customai-rag-'));
  const file = path.join(dir, 'rag-store.json');
  const service = createRagService({
    embedder: createHashingEmbedderForTests(),
    store: createJsonRagStore(file),
    llm: async () => 'unused'
  });

  await service.ingestDocument('notes', 'First version about apples and orchards.');
  await service.ingestDocument('notes', 'Second version about bananas and markets.');
  await service.ingestDocument('other', 'Something about trains and stations.');

  const reopened = createJsonRagStore(file);
  assert.equal(reopened.count(), 2);
  assert.deepEqual(reopened.sources(), ['notes', 'other']);
  const texts = reopened.all().map((c) => c.text).join(' ');
  assert.match(texts, /bananas/);
  assert.doesNotMatch(texts, /apples/);
});
