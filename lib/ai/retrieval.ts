import type { AICitation, KnowledgeChunk } from '../../types/workspace';

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

const STOP_WORDS = new Set([
  'o', 'a', 'os', 'as', 'um', 'uma', 'de', 'do', 'da', 'dos', 'das',
  'em', 'no', 'na', 'nos', 'nas', 'por', 'para', 'com', 'sem', 'sobre',
  'que', 'como', 'qual', 'quais', 'quando', 'onde', 'porque', 'e', 'ou',
  'the', 'is', 'are', 'of', 'in', 'to', 'and', 'or', 'what', 'how',
]);

export function tokenizeForSearch(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
}

export function lexicalScore(query: string, chunkText: string, title = ''): number {
  const queryTokens = tokenizeForSearch(query);
  if (queryTokens.length === 0) return 0;

  const haystack = tokenizeForSearch(`${title} ${chunkText}`);
  if (haystack.length === 0) return 0;

  const haystackSet = new Set(haystack);
  let matches = 0;
  let exactPhraseBonus = 0;

  for (const qt of queryTokens) {
    if (haystackSet.has(qt)) {
      matches += 1;
    }
  }

  const normalizedQuery = query.toLowerCase().trim();
  if (normalizedQuery.length > 4 && chunkText.toLowerCase().includes(normalizedQuery)) {
    exactPhraseBonus = 0.25;
  }

  return Math.min(1, matches / queryTokens.length + exactPhraseBonus);
}

export interface ScoredChunk {
  chunk: KnowledgeChunk;
  score: number;
}

export function retrieveRelevantChunks(params: {
  query: string;
  queryEmbedding?: number[] | null;
  chunks: KnowledgeChunk[];
  maxResults?: number;
  minScore?: number;
}): ScoredChunk[] {
  const maxResults = params.maxResults ?? 6;
  const minScore = params.minScore ?? 0.12;

  const scored: ScoredChunk[] = params.chunks.map((chunk) => {
    const lex = lexicalScore(params.query, chunk.content, chunk.title);
    const hasBothVectors =
      Boolean(params.queryEmbedding?.length) &&
      Boolean(chunk.embedding?.length) &&
      params.queryEmbedding!.length === chunk.embedding!.length;

    const sem = hasBothVectors
      ? Math.max(0, cosineSimilarity(params.queryEmbedding!, chunk.embedding!))
      : 0;

    // Hybrid blend when embeddings exist; pure lexical fallback otherwise
    const combined = hasBothVectors ? sem * 0.7 + lex * 0.3 : lex;
    return { chunk, score: Number(combined.toFixed(4)) };
  });

  return scored
    .filter((item) => item.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxResults);
}

export function buildCitationsFromScoredChunks(scored: ScoredChunk[]): AICitation[] {
  return scored.map(({ chunk, score }) => ({
    id: chunk.id,
    origin_type: chunk.origin_type,
    origin_id: chunk.origin_id,
    title: chunk.metadata?.originTitle || chunk.title,
    snippet:
      chunk.content.length > 210
        ? `${chunk.content.slice(0, 207).trim()}…`
        : chunk.content,
    pageNumber: chunk.metadata?.pageNumber,
    score,
  }));
}
