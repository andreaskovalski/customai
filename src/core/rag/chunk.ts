export interface ChunkOptions {
  /** Maximum characters per chunk. Default 900. */
  maxChars?: number;
  /** Characters repeated from the end of one chunk at the start of the next. Default 150. */
  overlapChars?: number;
}

/**
 * Split a document into overlapping chunks for embedding.
 *
 * Why chunks at all: an embedding of a whole book is a blurry average of
 * everything in it, and the whole book will not fit into a prompt anyway.
 * A chunk is small enough to be about one thing, so similarity search can
 * find the passage that actually answers the question.
 *
 * Why overlap: a fact that sits exactly on a boundary would otherwise be
 * cut in half and match neither side well. Repeating the tail of the
 * previous chunk keeps such facts whole in at least one chunk.
 *
 * Boundaries prefer paragraph breaks, then sentence ends, then spaces;
 * a single over-long word is hard-split as a last resort.
 */
export function chunkText(text: string, options: ChunkOptions = {}): string[] {
  const maxChars = Math.max(50, Math.floor(options.maxChars ?? 900));
  const overlap = Math.min(
    Math.max(0, Math.floor(options.overlapChars ?? 150)),
    Math.floor(maxChars / 2)
  );

  const normalized = String(text ?? '').replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];
  if (normalized.length <= maxChars) return [normalized];

  const chunks: string[] = [];
  let start = 0;

  while (start < normalized.length) {
    let end = Math.min(start + maxChars, normalized.length);

    if (end < normalized.length) {
      end = findBoundary(normalized, start, end);
    }

    const piece = normalized.slice(start, end).trim();
    if (piece) chunks.push(piece);
    if (end >= normalized.length) break;

    // Step back by the overlap, then forward to a word boundary so the
    // next chunk does not start mid-word.
    let next = Math.max(start + 1, end - overlap);
    while (next < end && !/\s/.test(normalized[next - 1])) next++;
    start = next;
  }

  return chunks;
}

function findBoundary(text: string, start: number, hardEnd: number): number {
  // Only look in the second half of the window, so chunks stay reasonably full.
  const floor = start + Math.floor((hardEnd - start) / 2);
  const window = text.slice(floor, hardEnd);

  const paragraph = window.lastIndexOf('\n\n');
  if (paragraph >= 0) return floor + paragraph;

  const sentence = Math.max(
    window.lastIndexOf('. '),
    window.lastIndexOf('! '),
    window.lastIndexOf('? '),
    window.lastIndexOf('\n')
  );
  if (sentence >= 0) return floor + sentence + 1;

  const space = window.lastIndexOf(' ');
  if (space >= 0) return floor + space;

  return hardEnd;
}
