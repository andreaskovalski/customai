import fs from 'fs';
import path from 'path';

export interface RagChunk {
  /** Stable id: `${source}#${index}`. */
  id: string;
  /** Where the chunk came from, e.g. a file name or document title. */
  source: string;
  /** Position of the chunk inside its document, from 0. */
  index: number;
  text: string;
  vector: number[];
  createdAt: number;
}

export interface RagHit {
  chunk: RagChunk;
  /** Cosine similarity, -1..1. Higher means closer in meaning. */
  score: number;
}

export interface SearchOptions {
  topK?: number;
  /** Hits below this cosine score are dropped. Default 0.2. */
  threshold?: number;
}

/**
 * Cosine similarity: the cosine of the angle between two vectors.
 * 1 = same direction (same meaning), 0 = unrelated, -1 = opposite.
 * Length does not matter, only direction, which is what we want for text.
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  const length = Math.min(a.length, b.length);
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

/** Pure search over an in-memory chunk list: score all, filter, take top-k. */
export function searchChunks(chunks: RagChunk[], queryVector: number[], options: SearchOptions = {}): RagHit[] {
  const topK = Math.max(1, Math.floor(options.topK ?? 4));
  const threshold = options.threshold ?? 0.2;

  return chunks
    .map((chunk) => ({ chunk, score: cosineSimilarity(queryVector, chunk.vector) }))
    .filter((hit) => hit.score >= threshold)
    .sort((x, y) => y.score - x.score)
    .slice(0, topK);
}

export interface RagStore {
  /** Replace all chunks of a source (re-ingesting a document is idempotent). */
  replaceSource(source: string, chunks: RagChunk[]): void;
  all(): RagChunk[];
  search(queryVector: number[], options?: SearchOptions): RagHit[];
  count(): number;
  sources(): string[];
}

interface StoreData {
  chunks: RagChunk[];
}

/**
 * JSON-file store, in the same style as the existing text/context stores.
 * Chosen over SQLite/pgvector on purpose: zero new dependencies, the whole
 * knowledge base is one inspectable file, and brute-force cosine over a few
 * thousand chunks takes milliseconds. When the corpus outgrows that, the
 * RagStore interface is the seam where pgvector/Qdrant would slot in.
 */
export function createJsonRagStore(storePath: string = '.runtime/rag-store.json'): RagStore {
  const filePath = path.resolve(process.cwd(), storePath);

  function load(): StoreData {
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as StoreData;
      return { chunks: Array.isArray(parsed.chunks) ? parsed.chunks : [] };
    } catch {
      return { chunks: [] };
    }
  }

  function persist(data: StoreData): void {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(data), 'utf-8');
  }

  return {
    replaceSource(source, chunks) {
      const kept = load().chunks.filter((c) => c.source !== source);
      persist({ chunks: [...kept, ...chunks] });
    },
    all() {
      return load().chunks;
    },
    search(queryVector, options) {
      return searchChunks(load().chunks, queryVector, options);
    },
    count() {
      return load().chunks.length;
    },
    sources() {
      return [...new Set(load().chunks.map((c) => c.source))].sort();
    }
  };
}
