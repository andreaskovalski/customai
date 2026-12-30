import { RagAnswer } from './ragService';

export interface EvalCase {
  id: string;
  question: string;
  /** Words copied from the document that a retrieved chunk must contain. Omit when the answer is not in the documents. */
  evidence?: string;
  /** Facts the answer must mention, e.g. "03:00". Used only for answerable cases. */
  expect?: string[];
}

export interface EvalSet {
  documents: Array<{ source: string; text: string }>;
  cases: EvalCase[];
}

/**
 * - retrieval: the right chunk was not found, so the model never had a chance
 * - generation: the chunk was there, but the answer misses a fact or a valid citation
 * - should_refuse: the answer is not in the documents, yet the model answered
 * - error: the request failed; it stays in the total instead of disappearing
 */
export type EvalOutcome = 'pass' | 'retrieval' | 'generation' | 'should_refuse' | 'error';

export interface EvalRow {
  id: string;
  outcome: EvalOutcome;
  /** null when there is nothing to retrieve or the request failed. */
  retrieved: boolean | null;
  detail: string;
}

export interface EvalReport {
  rows: EvalRow[];
  total: number;
  passed: number;
  /** Cases that have evidence to find, including failed requests. */
  answerable: number;
  retrievalHits: number;
}

const flat = (text: string) => text.replace(/\s+/g, ' ').toLowerCase();

export function judge(testCase: EvalCase, result: RagAnswer): EvalRow {
  const { id, evidence, expect = [] } = testCase;
  if (!evidence) {
    const refused = result.grounding.status === 'not_found';
    return {
      id,
      outcome: refused ? 'pass' : 'should_refuse',
      retrieved: null,
      detail: refused ? '' : result.answer
    };
  }
  if (!result.retrieved.some((chunk) => flat(chunk.text).includes(flat(evidence)))) {
    return { id, outcome: 'retrieval', retrieved: false, detail: `not retrieved: "${evidence}"` };
  }
  const missing = expect.filter((fact) => !flat(result.answer).includes(flat(fact)));
  if (missing.length > 0 || result.grounding.status !== 'cited') {
    const why = [`citations: ${result.grounding.status}`];
    if (missing.length > 0) why.unshift(`missing: ${missing.join(', ')}`);
    return { id, outcome: 'generation', retrieved: true, detail: why.join('; ') };
  }
  return { id, outcome: 'pass', retrieved: true, detail: '' };
}

/** Catch mistakes in the set itself before they show up as "bad quality". */
export function validateEvalSet(set: EvalSet): void {
  const ids = new Set<string>();
  if (set.cases.length === 0) throw new Error('The evaluation set has no cases');
  for (const { id, evidence } of set.cases) {
    if (ids.has(id)) throw new Error(`Duplicate case id: ${id}`);
    ids.add(id);
    if (evidence && !set.documents.some((doc) => flat(doc.text).includes(flat(evidence)))) {
      throw new Error(`Case ${id}: evidence is not in any document`);
    }
  }
}

export async function runEval(set: EvalSet, ask: (question: string) => Promise<RagAnswer>): Promise<EvalReport> {
  validateEvalSet(set);
  const rows: EvalRow[] = [];
  for (const testCase of set.cases) {
    try {
      rows.push(judge(testCase, await ask(testCase.question)));
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      rows.push({ id: testCase.id, outcome: 'error', retrieved: null, detail });
    }
  }
  return {
    rows,
    total: rows.length,
    passed: rows.filter((row) => row.outcome === 'pass').length,
    answerable: set.cases.filter((c) => c.evidence).length,
    retrievalHits: rows.filter((row) => row.retrieved).length
  };
}
