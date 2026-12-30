import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import type { NexoraDatabase } from './db.ts';
import type { LearningResource, RagRetrievedChunk } from '../types/nexora.ts';

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim().length < 10) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function cleanAndNormalizeText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\t/g, ' ')
    .replace(/[ ]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function splitIntoChunks(text: string, maxChunkChars = 480, overlapChars = 60): string[] {
  const normalized = cleanAndNormalizeText(text);
  if (!normalized) return [];
  if (normalized.length <= maxChunkChars) return [normalized];

  const paragraphs = normalized.split(/\n\n+/);
  const chunks: string[] = [];
  let buffer = '';

  for (const para of paragraphs) {
    if ((buffer + '\n\n' + para).trim().length <= maxChunkChars) {
      buffer = (buffer ? buffer + '\n\n' : '') + para;
    } else {
      if (buffer) {
        chunks.push(buffer.trim());
        const tail = buffer.slice(Math.max(0, buffer.length - overlapChars)).trim();
        buffer = tail ? `${tail} ${para}` : para;
      } else {
        // Long single paragraph: split by sentence/space boundary
        let start = 0;
        while (start < para.length) {
          const end = Math.min(para.length, start + maxChunkChars);
          chunks.push(para.slice(start, end).trim());
          start = end - overlapChars;
          if (start < 0 || end === para.length) break;
        }
        buffer = '';
      }
    }
  }

  if (buffer.trim()) {
    chunks.push(buffer.trim());
  }

  return chunks;
}

export async function generateTextEmbedding(text: string): Promise<number[] | null> {
  const ai = getAiClient();
  if (!ai) return null;

  try {
    const result = await ai.models.embedContent({
      model: 'gemini-embedding-2',
      contents: text,
    });
    const values = result.embeddings?.[0]?.values;
    if (Array.isArray(values) && values.length > 0) {
      return values;
    }
    return null;
  } catch (err) {
    console.warn('[RAG] Embedding provider unavailable, falling back to keyword lookup:', (err as Error).message);
    return null;
  }
}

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

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

function keywordScore(queryTokens: string[], docText: string, topicBoostText: string): number {
  if (queryTokens.length === 0) return 0;
  const docLower = docText.toLowerCase();
  const topicLower = topicBoostText.toLowerCase();
  let matches = 0;

  for (const token of queryTokens) {
    if (topicLower.includes(token)) {
      matches += 1.5;
    } else if (docLower.includes(token)) {
      matches += 1.0;
    }
  }

  return Math.min(1, Math.round((matches / (queryTokens.length * 1.4)) * 1000) / 1000);
}

export interface IngestResourceInput {
  skillId: string;
  title: string;
  provider: string;
  url: string;
  topic: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  resourceType: 'Documentation' | 'Tutorial' | 'Course' | 'Practice' | 'Video';
  description: string;
  documentContent?: string;
  licenseOrAccess?: string;
}

export async function ingestLearningResource(
  db: NexoraDatabase,
  input: IngestResourceInput,
  options?: { skipEmbeddings?: boolean }
): Promise<{
  resource: LearningResource;
  chunksCreated: number;
  embeddingsGenerated: number;
}> {
  const skillRow = db.prepare(`SELECT id, name FROM skills WHERE id = ?`).get(input.skillId) as
    | { id: string; name: string }
    | undefined;
  if (!skillRow) {
    throw new Error('Selected skill does not exist in the career knowledge catalog.');
  }

  // Block unsafe URL schemes (XSS/SSRF protection)
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(input.url);
  } catch {
    throw new Error('Invalid resource URL format.');
  }
  if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
    throw new Error('Resource URL must use http:// or https://.');
  }

  const resourceId = `res-${crypto.randomUUID()}`;
  const metadata = {
    publisher: input.provider.trim(),
    verified: true,
    licenseOrAccess: input.licenseOrAccess?.trim() || 'Curated Reference',
    lastVerified: new Date().toISOString().slice(0, 7),
  };

  db.prepare(
    `INSERT INTO learning_resources
     (id, skill_id, title, provider, url, topic, difficulty, resource_type, description, source_metadata_json, is_curated)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
  ).run(
    resourceId,
    input.skillId,
    input.title.trim(),
    input.provider.trim(),
    parsedUrl.toString(),
    input.topic.trim(),
    input.difficulty,
    input.resourceType,
    input.description.trim(),
    JSON.stringify(metadata)
  );

  const normalizedContent = cleanAndNormalizeText(
    input.documentContent?.trim() || `${input.title}. ${input.topic}. ${input.description}`
  );
  const chunks = splitIntoChunks(normalizedContent);

  let embeddingsGenerated = 0;
  const insertChunk = db.prepare(
    `INSERT INTO resource_chunks (id, resource_id, chunk_index, content, metadata_json, embedding_json)
     VALUES (?, ?, ?, ?, ?, ?)`
  );

  for (let i = 0; i < chunks.length; i++) {
    const chunkText = chunks[i];
    const vector = options?.skipEmbeddings ? null : await generateTextEmbedding(chunkText);
    if (vector) embeddingsGenerated++;

    insertChunk.run(
      `chunk-${crypto.randomUUID()}`,
      resourceId,
      i,
      chunkText,
      JSON.stringify({
        title: input.title.trim(),
        provider: input.provider.trim(),
        url: parsedUrl.toString(),
        topic: input.topic.trim(),
        skillId: input.skillId,
        skillName: skillRow.name,
        difficulty: input.difficulty,
        resourceType: input.resourceType,
        ...metadata,
      }),
      vector ? JSON.stringify(vector) : null
    );
  }

  return {
    resource: {
      id: resourceId,
      skillId: input.skillId,
      skillName: skillRow.name,
      title: input.title.trim(),
      provider: input.provider.trim(),
      url: parsedUrl.toString(),
      topic: input.topic.trim(),
      difficulty: input.difficulty,
      resourceType: input.resourceType,
      description: input.description.trim(),
      sourceMetadata: metadata,
      isCurated: true,
    },
    chunksCreated: chunks.length,
    embeddingsGenerated,
  };
}

/**
 * Retrieve relevant learning resource chunks using vector similarity when embeddings exist,
 * with deterministic keyword/topic fallback whenever embeddings are unavailable.
 */
export async function retrieveRelevantResources(
  db: NexoraDatabase,
  params: {
    query: string;
    skillId?: string;
    careerId?: string;
    topK?: number;
    preferKeywordOnly?: boolean;
  }
): Promise<{
  results: RagRetrievedChunk[];
  retrievalMethod: 'vector' | 'keyword';
}> {
  const topK = Math.min(12, Math.max(1, params.topK ?? 5));

  let sql = `
    SELECT
      rc.id AS chunk_id,
      rc.resource_id,
      rc.content,
      rc.metadata_json,
      rc.embedding_json,
      lr.title,
      lr.provider,
      lr.url,
      lr.topic,
      lr.difficulty,
      lr.resource_type,
      lr.description,
      lr.source_metadata_json,
      s.name AS skill_name,
      s.id AS skill_id
    FROM resource_chunks rc
    INNER JOIN learning_resources lr ON lr.id = rc.resource_id
    INNER JOIN skills s ON s.id = lr.skill_id
  `;

  const conditions: string[] = [];
  const bindParams: unknown[] = [];

  if (params.skillId) {
    conditions.push('lr.skill_id = ?');
    bindParams.push(params.skillId);
  }
  if (params.careerId) {
    conditions.push('lr.skill_id IN (SELECT skill_id FROM career_skills WHERE career_id = ?)');
    bindParams.push(params.careerId);
  }

  if (conditions.length > 0) {
    sql += ` WHERE ${conditions.join(' AND ')}`;
  }

  const rows = db.prepare(sql).all(...bindParams) as Array<{
    chunk_id: string;
    resource_id: string;
    content: string;
    metadata_json: string;
    embedding_json: string | null;
    title: string;
    provider: string;
    url: string;
    topic: string;
    difficulty: string;
    resource_type: string;
    description: string;
    source_metadata_json: string;
    skill_name: string;
    skill_id: string;
  }>;

  if (rows.length === 0) {
    return { results: [], retrievalMethod: 'keyword' };
  }

  const embeddedRows = rows.filter((r) => r.embedding_json);
  let queryEmbedding: number[] | null = null;
  if (!params.preferKeywordOnly && embeddedRows.length > 0) {
    queryEmbedding = await generateTextEmbedding(params.query);
  }

  const queryTokens = tokenize(params.query);
  const usingVector = Boolean(queryEmbedding && embeddedRows.length > 0);

  const scored = rows.map((r) => {
    let score = 0;
    let method: 'vector' | 'keyword' = 'keyword';

    if (usingVector && queryEmbedding && r.embedding_json) {
      try {
        const vec = JSON.parse(r.embedding_json) as number[];
        score = Math.round(cosineSimilarity(queryEmbedding, vec) * 1000) / 1000;
        method = 'vector';
      } catch {
        score = keywordScore(queryTokens, `${r.content} ${r.description}`, `${r.title} ${r.topic} ${r.skill_name}`);
      }
    } else {
      score = keywordScore(queryTokens, `${r.content} ${r.description}`, `${r.title} ${r.topic} ${r.skill_name}`);
    }

    let sourceMetadata: Record<string, unknown> = {};
    try {
      sourceMetadata = JSON.parse(r.source_metadata_json || '{}') as Record<string, unknown>;
    } catch {
      sourceMetadata = {};
    }

    return {
      chunkId: r.chunk_id,
      resourceId: r.resource_id,
      title: r.title,
      provider: r.provider,
      url: r.url,
      topic: r.topic,
      skillName: r.skill_name,
      difficulty: r.difficulty,
      resourceType: r.resource_type,
      description: r.description,
      excerpt: r.content,
      sourceMetadata,
      similarityScore: score,
      retrievalMethod: method,
    };
  });

  scored.sort((a, b) => b.similarityScore - a.similarityScore);

  // Deduplicate by resourceId while keeping highest scoring chunk
  const seenResources = new Set<string>();
  const deduped: RagRetrievedChunk[] = [];
  for (const item of scored) {
    if (seenResources.has(item.resourceId)) continue;
    if (item.similarityScore <= 0 && queryTokens.length > 0 && deduped.length > 0) continue;
    seenResources.add(item.resourceId);
    deduped.push(item);
    if (deduped.length >= topK) break;
  }

  return {
    results: deduped,
    retrievalMethod: usingVector ? 'vector' : 'keyword',
  };
}
