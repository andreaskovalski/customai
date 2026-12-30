import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { createHashingEmbedderForTests } from '../src/core/rag/embedder';
import { EvalCase, EvalSet, judge, runEval, validateEvalSet } from '../src/core/rag/eval';
import { checkGrounding, NOT_IN_KNOWLEDGE_BASE } from '../src/core/rag/grounding';
import { createRagService, RagAnswer } from '../src/core/rag/ragService';
import { createJsonRagStore } from '../src/core/rag/store';

test('grounding: reads single, grouped and range citations', () => {
  assert.deepEqual(checkGrounding('A [2]. B [1][2].', 3), { status: 'cited', cited: [1, 2], invalid: [] });
  assert.deepEqual(checkGrounding('A [1, 3].', 3).cited, [1, 3]);
  assert.deepEqual(checkGrounding('A [1-3].', 3).cited, [1, 2, 3]);
});

test('grounding: a number without a passage is invalid even next to a valid one', () => {
  assert.deepEqual(checkGrounding('A [1]. B [7].', 2), { status: 'invalid_citation', cited: [1], invalid: [7] });
  assert.deepEqual(checkGrounding('A [0].', 2).invalid, [0]);
  assert.deepEqual(checkGrounding('A [1-900000000].', 2).invalid, [900000000]);
});

test('grounding: no citation is flagged, an honest refusal is not', () => {
  assert.equal(checkGrounding('Backups run at night.', 2).status, 'uncited');
  assert.equal(checkGrounding(NOT_IN_KNOWLEDGE_BASE, 2).status, 'not_found');
  assert.equal(checkGrounding('I don’t have that in the knowledge base', 2).status, 'not_found');
  assert.equal(checkGrounding(`${NOT_IN_KNOWLEDGE_BASE} But probably 5 days.`, 2).status, 'uncited');
});

async function serviceAnswering(answer: string) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'customai-grounding-'));
  const service = createRagService({
    embedder: createHashingEmbedderForTests(),
    store: createJsonRagStore(path.join(dir, 'store.json')),
    threshold: -1,
    llm: async () => answer
  });
  await service.ingestDocument('first', 'Backups run every night.');
  await service.ingestDocument('second', 'Quantum physics is unrelated.');
  return service.ask('When do backups run every night?');
}

test('service: citations list only what the answer cites, not every retrieved chunk', async () => {
  const result = await serviceAnswering('Every night [1].');
  assert.equal(result.retrieved.length, 2);
  assert.deepEqual(result.citations.map((c) => [c.number, c.source]), [[1, 'first']]);
});

test('service: a refusal by the model carries no citations', async () => {
  const result = await serviceAnswering(NOT_IN_KNOWLEDGE_BASE);
  assert.equal(result.grounding.status, 'not_found');
  assert.deepEqual(result.citations, []);
});

const answerable: EvalCase = { id: 'x', question: 'When?', evidence: 'at 03:00', expect: ['03:00'] };

function result(answer: string, passages: string[]): RagAnswer {
  return {
    answer,
    citations: [],
    grounding: checkGrounding(answer, passages.length),
    retrieved: passages.map((text, i) => ({ source: 's', chunkId: `s#${i}`, score: 1, text }))
  };
}

test('eval: separates retrieval failures from generation failures', () => {
  assert.equal(judge(answerable, result('At 03:00 [1].', ['Runs at\n03:00.'])).outcome, 'pass');
  assert.equal(judge(answerable, result('At 03:00 [1].', ['Something else.'])).outcome, 'retrieval');
  assert.equal(judge(answerable, result('At noon [1].', ['Runs at 03:00.'])).outcome, 'generation');
  assert.equal(judge(answerable, result('At 03:00.', ['Runs at 03:00.'])).outcome, 'generation');
});

test('eval: a question without an answer must be refused', () => {
  const absent = { id: 'y', question: 'Where?' };
  assert.equal(judge(absent, result(NOT_IN_KNOWLEDGE_BASE, ['Runs at 03:00.'])).outcome, 'pass');
  assert.equal(judge(absent, result('In the cloud [1].', ['Runs at 03:00.'])).outcome, 'should_refuse');
});

test('eval: failed requests stay in the total', async () => {
  const set: EvalSet = { documents: [{ source: 's', text: 'Runs at 03:00.' }], cases: [answerable, { ...answerable, id: 'z' }] };
  let calls = 0;
  const report = await runEval(set, async () => {
    if (calls++ === 0) throw new Error('timeout');
    return result('At 03:00 [1].', ['Runs at 03:00.']);
  });
  assert.deepEqual(report.rows.map((r) => r.outcome), ['error', 'pass']);
  assert.deepEqual([report.passed, report.total, report.retrievalHits, report.answerable], [1, 2, 1, 2]);
});

test('eval: the bundled set is valid, a broken one is refused', () => {
  const bundled = JSON.parse(fs.readFileSync(path.join(__dirname, '../eval/rag-gold.json'), 'utf-8')) as EvalSet;
  validateEvalSet(bundled);
  assert.throws(() => validateEvalSet({ ...bundled, documents: [] }), /evidence is not in any document/);
  assert.throws(() => validateEvalSet({ ...bundled, cases: [answerable, answerable] }), /Duplicate|evidence/);
});
