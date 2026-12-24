import axios from 'axios';

/**
 * Turns text into vectors. The same embedder (same model) must be used for
 * documents and for questions: vectors from different models live in
 * different spaces and cannot be compared.
 */
export interface Embedder {
  /** Human-readable id, e.g. 'openai-compatible:text-embedding-3-small'. */
  name: string;
  /** One vector per input text, in input order. */
  embed(texts: string[]): Promise<number[][]>;
}

export interface EmbedderOptions {
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  timeout?: number;
  /** Injectable HTTP POST for tests. Defaults to axios. */
  post?: (url: string, body: unknown, headers: Record<string, string>, timeout: number) => Promise<unknown>;
}

const DEFAULT_BASE_URL = 'https://api.openai.com/v1';
const DEFAULT_MODEL = 'text-embedding-3-small';

/**
 * Embeddings via any OpenAI-compatible `/embeddings` endpoint.
 *
 * Configuration (env, all optional except a key for hosted endpoints):
 * - EMBEDDING_API_KEY   (falls back to OPENAI_API_KEY)
 * - EMBEDDING_BASE_URL  (falls back to OPENAI_BASE_URL, then api.openai.com)
 * - EMBEDDING_MODEL     (default text-embedding-3-small)
 *
 * Local, free option — Ollama:
 *   EMBEDDING_BASE_URL=http://localhost:11434/v1
 *   EMBEDDING_MODEL=nomic-embed-text        (ollama pull nomic-embed-text)
 *   EMBEDDING_API_KEY=ollama                (required by the shape, ignored)
 */
export function createOpenAICompatibleEmbedder(options: EmbedderOptions = {}): Embedder {
  const baseUrl = (options.baseUrl || process.env.EMBEDDING_BASE_URL || process.env.OPENAI_BASE_URL || DEFAULT_BASE_URL)
    .replace(/\/+$/, '');
  const model = options.model || process.env.EMBEDDING_MODEL || DEFAULT_MODEL;
  const timeout = options.timeout ?? Number(process.env.EMBEDDING_TIMEOUT_MS || 30000);

  const post =
    options.post ??
    (async (url: string, body: unknown, headers: Record<string, string>, ms: number) => {
      const response = await axios.post(url, body, { headers, timeout: ms });
      return response.data;
    });

  return {
    name: `openai-compatible:${model}`,
    async embed(texts: string[]): Promise<number[][]> {
      if (texts.length === 0) return [];
      const apiKey = options.apiKey || process.env.EMBEDDING_API_KEY || process.env.OPENAI_API_KEY;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

      const data = (await post(`${baseUrl}/embeddings`, { model, input: texts }, headers, timeout)) as {
        data?: Array<{ index?: number; embedding?: number[] }>;
      };

      const rows = [...(data.data ?? [])].sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
      if (rows.length !== texts.length || rows.some((r) => !Array.isArray(r.embedding))) {
        throw new Error(
          `Embeddings endpoint returned ${rows.length} vectors for ${texts.length} texts ` +
            `(model ${model}, base ${baseUrl}). Check EMBEDDING_* env vars.`
        );
      }
      return rows.map((r) => r.embedding as number[]);
    }
  };
}

/**
 * TEST-ONLY deterministic embedder: bag-of-words hashing into a fixed-size
 * normalized vector. Texts sharing words get similar vectors, which is
 * enough to test retrieval plumbing offline. It is NOT semantic search and
 * must never serve real questions — production uses the embedder above.
 */
export function createHashingEmbedderForTests(dimensions = 64): Embedder {
  return {
    name: 'hashing-test-only',
    async embed(texts: string[]): Promise<number[][]> {
      return texts.map((text) => {
        const vector = new Array<number>(dimensions).fill(0);
        const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
        for (const word of words) {
          let hash = 2166136261;
          for (let i = 0; i < word.length; i++) {
            hash ^= word.charCodeAt(i);
            hash = Math.imul(hash, 16777619);
          }
          vector[Math.abs(hash) % dimensions] += 1;
        }
        const norm = Math.sqrt(vector.reduce((sum, v) => sum + v * v, 0));
        return norm === 0 ? vector : vector.map((v) => v / norm);
      });
    }
  };
}
