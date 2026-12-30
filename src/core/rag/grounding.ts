export const NOT_IN_KNOWLEDGE_BASE = "I don't have that in the knowledge base.";

/**
 * - cited: every citation number points at a passage the model was given
 * - uncited: an answer with no citation at all
 * - invalid_citation: at least one number points at a passage that does not exist
 * - not_found: the honest "not in the knowledge base" reply
 */
export type GroundingStatus = 'cited' | 'uncited' | 'invalid_citation' | 'not_found';

export interface Grounding {
  status: GroundingStatus;
  /** Valid passage numbers used in the answer, ascending, without repeats. */
  cited: number[];
  /** Numbers in the answer that match no passage. */
  invalid: number[];
}

/** The prompt asks for an exact reply; models still vary the apostrophe, case and final dot. */
function isRefusal(answer: string): boolean {
  const normalize = (text: string) => text.trim().replace(/[’`]/g, "'").replace(/[.!\s]+$/, '').toLowerCase();
  return normalize(answer) === normalize(NOT_IN_KNOWLEDGE_BASE);
}

/** Reads [1], [1][2], [1, 2] and [1-3]. A reversed or huge range counts as its two ends. */
function citedNumbers(answer: string): number[] {
  const numbers = new Set<number>();
  for (const [, body] of answer.matchAll(/\[(\d+(?:\s*[,;–-]\s*\d+)*)\]/g)) {
    for (const part of body.split(/[,;]/)) {
      const ends = part.split(/[–-]/).map(Number);
      const from = ends[0];
      const to = ends[ends.length - 1];
      if (to > from && to - from <= 20) {
        for (let n = from; n <= to; n++) numbers.add(n);
      } else {
        ends.forEach((n) => numbers.add(n));
      }
    }
  }
  return [...numbers].sort((a, b) => a - b);
}

/**
 * The prompt asks the model to cite; this checks in code that it did.
 * It proves that a cited passage exists, NOT that the passage supports the
 * claim: that still needs a person or an evaluation set (see eval.ts).
 */
export function checkGrounding(answer: string, passageCount: number): Grounding {
  if (isRefusal(answer)) return { status: 'not_found', cited: [], invalid: [] };

  const numbers = citedNumbers(answer);
  const cited = numbers.filter((n) => n >= 1 && n <= passageCount);
  const invalid = numbers.filter((n) => n < 1 || n > passageCount);
  const status = invalid.length > 0 ? 'invalid_citation' : cited.length > 0 ? 'cited' : 'uncited';
  return { status, cited, invalid };
}
