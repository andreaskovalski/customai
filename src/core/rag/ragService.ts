import { ChatMessage } from '../types';
import { chunkText, ChunkOptions } from './chunk';
import { Embedder } from './embedder';
import { RagChunk, RagHit, RagStore } from './store';

export interface RagCitation {
  source: string;
  chunkId: string;
  score: number;
}

export interface RagAnswer {
  answer: string;
  citations: RagCitation[];
  /** Chunks that passed the threshold, best first. Empty = not in the knowledge base. */
  retrieved: Array<{ source: string; chunkId: string; score: number; text: string }>;
}

export interface RagServiceDeps {
  embedder: Embedder;
  store: RagStore;
  /** The generator: same shape as the LLM client's callLLM. */
  llm: (messages: ChatMessage[]) => Promise<string>;
  chunkOptions?: ChunkOptions;
  topK?: number;
  threshold?: number;
}

export const NOT_IN_KNOWLEDGE_BASE = "I don't have that in the knowledge base.";

/**
 * The prompt is where grounding is enforced: the model is told to answer
 * only from the retrieved passages, cite them as [1], [2], ..., and admit
 * ignorance instead of inventing. Retrieval decides what the model may see;
 * this text decides what it may do with it.
 */
export function buildRagPrompt(question: string, hits: RagHit[]): ChatMessage[] {
  const context = hits
    .map((hit, i) => `[${i + 1}] (source: ${hit.chunk.source})\n${hit.chunk.text}`)
    .join('\n\n');

  return [
    {
      role: 'system',
      content:
        'Answer the question using ONLY the passages below. ' +
        'Cite the passages you use as [1], [2], etc. ' +
        `If the passages do not contain the answer, reply exactly: ${NOT_IN_KNOWLEDGE_BASE} ` +
        'Do not use outside knowledge and do not invent facts.'
    },
    {
      role: 'user',
      content: `Passages:\n\n${context}\n\nQuestion: ${question}`
    }
  ];
}

export function createRagService(deps: RagServiceDeps) {
  const topK = deps.topK ?? 4;
  const threshold = deps.threshold ?? 0.2;

  /** Chunk a document, embed every chunk, store them under its source name. */
  async function ingestDocument(source: string, text: string): Promise<{ source: string; chunks: number }> {
    const pieces = chunkText(text, deps.chunkOptions);
    if (pieces.length === 0) return { source, chunks: 0 };

    const vectors = await deps.embedder.embed(pieces);
    const now = Date.now();
    const chunks: RagChunk[] = pieces.map((piece, index) => ({
      id: `${source}#${index}`,
      source,
      index,
      text: piece,
      vector: vectors[index],
      createdAt: now
    }));

    deps.store.replaceSource(source, chunks);
    return { source, chunks: chunks.length };
  }

  /**
   * Embed the question with the SAME model, find the closest chunks, and
   * let the LLM answer from those chunks only. If nothing clears the
   * threshold, the LLM is not called at all: no context, no guessing.
   */
  async function ask(question: string, options: { topK?: number; threshold?: number } = {}): Promise<RagAnswer> {
    const [queryVector] = await deps.embedder.embed([question]);
    const hits = deps.store.search(queryVector, {
      topK: options.topK ?? topK,
      threshold: options.threshold ?? threshold
    });

    if (hits.length === 0) {
      return { answer: NOT_IN_KNOWLEDGE_BASE, citations: [], retrieved: [] };
    }

    const answer = await deps.llm(buildRagPrompt(question, hits));
    return {
      answer,
      citations: hits.map((hit) => ({
        source: hit.chunk.source,
        chunkId: hit.chunk.id,
        score: Number(hit.score.toFixed(4))
      })),
      retrieved: hits.map((hit) => ({
        source: hit.chunk.source,
        chunkId: hit.chunk.id,
        score: Number(hit.score.toFixed(4)),
        text: hit.chunk.text
      }))
    };
  }

  return {
    ingestDocument,
    ask,
    stats: () => ({ chunks: deps.store.count(), sources: deps.store.sources(), embedder: deps.embedder.name })
  };
}

export type RagService = ReturnType<typeof createRagService>;
