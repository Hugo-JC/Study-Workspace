import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildKnowledgeChunks,
  tiptapJsonToMarkdown,
  tiptapJsonToPlainText,
} from './documents/chunking';
import { sanitizeFilename, validateSourceUpload } from './documents/parsers';
import {
  buildCitationsFromScoredChunks,
  cosineSimilarity,
  retrieveRelevantChunks,
} from './ai/retrieval';
import {
  createInitialFSRSState,
  isCardDue,
  previewFSRSIntervals,
  reviewCardWithFSRS,
} from './fsrs/adapter';
import { clampStudyDuration, computeStudyMetrics } from './progress/metrics';
import { createEmptyWorkspace } from './data/seed';
import type { TipTapNode } from '../types/workspace';

test('TipTap JSON converts cleanly to plain text and Markdown', () => {
  const doc: TipTapNode = {
    type: 'doc',
    content: [
      {
        type: 'heading',
        attrs: { level: 1 },
        content: [{ type: 'text', text: 'Segurança de Redes' }],
      },
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'O protocolo ' },
          { type: 'text', text: 'TLS 1.3', marks: [{ type: 'bold' }] },
          { type: 'text', text: ' protege dados em trânsito.' },
        ],
      },
      {
        type: 'taskList',
        content: [
          {
            type: 'taskItem',
            attrs: { checked: true },
            content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Rever handshake' }] }],
          },
        ],
      },
    ],
  };

  const plain = tiptapJsonToPlainText(doc);
  assert.ok(plain.includes('Segurança de Redes'));
  assert.ok(plain.includes('TLS 1.3'));
  assert.ok(plain.includes('[x] Rever handshake'));

  const md = tiptapJsonToMarkdown(doc);
  assert.ok(md.includes('# Segurança de Redes'));
  assert.ok(md.includes('**TLS 1.3**'));
  assert.ok(md.includes('- [x] Rever handshake'));
});

test('Chunking preserves paragraph boundaries and page numbers', () => {
  const chunks = buildKnowledgeChunks({
    workspaceId: 'ws-1',
    originType: 'source',
    originId: 'src-1',
    title: 'Manual Cripto',
    text: '',
    pages: [
      {
        pageNumber: 3,
        text: 'Primeiro parágrafo sobre cifra simétrica AES.\n\nSegundo parágrafo sobre chaves de sessão.',
      },
    ],
    targetWords: 100,
    overlapWords: 15,
  });

  assert.equal(chunks.length, 1);
  assert.equal(chunks[0].metadata.pageNumber, 3);
  assert.ok(chunks[0].content.includes('AES'));
});

test('Upload validation rejects path traversal and unsupported formats', () => {
  assert.equal(sanitizeFilename('../../etc/passwd.txt'), 'passwd.txt');

  const invalidExt = validateSourceUpload({
    fileName: 'script.exe',
    mimeType: 'application/x-msdownload',
    sizeBytes: 1024,
  });
  assert.equal(invalidExt.ok, false);

  const tooLarge = validateSourceUpload({
    fileName: 'notes.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 50 * 1024 * 1024,
    maxBytes: 15 * 1024 * 1024,
  });
  assert.equal(tooLarge.ok, false);

  const valid = validateSourceUpload({
    fileName: 'Aula 01 - Introdução.md',
    mimeType: 'text/markdown',
    sizeBytes: 2048,
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.sourceType, 'md');
  }
});

test('Retrieval ranks relevant chunks and builds traceable citations', () => {
  const chunks = buildKnowledgeChunks({
    workspaceId: 'ws-1',
    originType: 'source',
    originId: 'src-tls',
    title: 'Guia TLS',
    text: 'TLS 1.3 reduz a latência do handshake para 1-RTT e remove cifras obsoletas como RC4.\n\nÁrvores binárias balanceadas garantem pesquisa em O(log n).',
    targetWords: 12,
    overlapWords: 0,
  });

  const hits = retrieveRelevantChunks({
    query: 'Como funciona o handshake TLS 1.3?',
    chunks,
    maxResults: 3,
    minScore: 0.1,
  });

  assert.ok(hits.length >= 1);
  assert.ok(hits[0].chunk.content.includes('TLS 1.3'));

  const citations = buildCitationsFromScoredChunks(hits);
  assert.equal(citations[0].origin_id, 'src-tls');
  assert.equal(cosineSimilarity([1, 0], [1, 0]), 1);
});

test('FSRS adapter schedules next due date and respects rating progression', () => {
  const t0 = new Date('2026-11-27T10:00:00.000Z');
  const initial = createInitialFSRSState(t0);
  assert.equal(isCardDue(initial.due, t0), true);

  const preview = previewFSRSIntervals(initial, t0);
  assert.ok(preview.again.length > 0);
  assert.ok(preview.good.length > 0);

  const afterGood = reviewCardWithFSRS(initial, 'good', t0);
  assert.ok(new Date(afterGood.dueAt).getTime() > t0.getTime());
  assert.equal(afterGood.nextState.reps, 1);
});

test('Study duration clamp caps abandoned timers safely', () => {
  assert.equal(clampStudyDuration(1200), 1200);
  assert.equal(clampStudyDuration(-10), 0);
  assert.equal(clampStudyDuration(999999), 4 * 60 * 60);
});

test('createEmptyWorkspace starts completely clean with zero demo records', () => {
  const empty = createEmptyWorkspace();
  assert.equal(empty.notebooks.length, 0);
  assert.equal(empty.pages.length, 0);
  assert.equal(empty.quickNotes.length, 0);
  assert.equal(empty.sources.length, 0);
  assert.equal(empty.decks.length, 0);
  assert.equal(empty.flashcards.length, 0);
  assert.equal(empty.quizzes.length, 0);
  assert.equal(empty.activityEvents.length, 0);
  assert.equal(empty.studySessions.length, 0);
});

test('computeStudyMetrics builds 84-day GitHub heatmap, real streaks, and reading/note stats', () => {
  const now = new Date('2026-12-08T12:00:00.000Z');
  const yesterday = new Date('2026-12-07T12:00:00.000Z');
  const twoDaysAgo = new Date('2026-12-06T12:00:00.000Z');

  const snap = createEmptyWorkspace();
  snap.settings.dailyReviewGoal = 10;
  snap.quickNotes.push({
    id: 'qn-1',
    workspace_id: snap.workspace.id,
    title: 'Nota Teste',
    content_json: { type: 'doc', content: [] },
    content_text: 'Ideia chave',
    pinned: true,
    color: 'teal',
    tags: [],
    created_at: now.toISOString(),
    updated_at: now.toISOString(),
  });
  snap.sources.push({
    id: 'src-1',
    workspace_id: snap.workspace.id,
    title: 'Artigo',
    source_type: 'txt',
    storage_path: 'local/artigo.txt',
    mime_type: 'text/plain',
    size_bytes: 120,
    processing_status: 'ready',
    processing_error: null,
    extracted_text: 'Conteúdo do artigo.',
    page_count: 1,
    ai_enabled: true,
    reading_progress: 50,
    notebook_ids: [],
    created_at: now.toISOString(),
    updated_at: now.toISOString(),
  });
  snap.reviewLogs.push(
    {
      id: 'rl-1',
      flashcard_id: 'c1',
      rating: 'good',
      reviewed_at: now.toISOString(),
      elapsed_days: 0,
      scheduled_days: 1,
    },
    {
      id: 'rl-2',
      flashcard_id: 'c2',
      rating: 'again',
      reviewed_at: yesterday.toISOString(),
      elapsed_days: 0,
      scheduled_days: 0,
    }
  );
  snap.activityEvents.push({
    id: 'ev-1',
    workspace_id: snap.workspace.id,
    event_type: 'note_created',
    entity_type: 'quick_note',
    entity_id: 'qn-1',
    title: 'Nota criada',
    metadata: {},
    created_at: twoDaysAgo.toISOString(),
  });
  snap.studySessions.push({
    id: 'ss-1',
    workspace_id: snap.workspace.id,
    notebook_id: null,
    page_id: null,
    started_at: now.toISOString(),
    ended_at: now.toISOString(),
    duration_seconds: 1500,
    status: 'completed',
  });

  const metrics = computeStudyMetrics(snap, now, { utc: true });
  assert.equal(metrics.heatmapDays.length, 84);
  assert.equal(metrics.currentStreakDays, 3);
  assert.equal(metrics.bestStreakDays, 3);
  assert.equal(metrics.todayReviewsCount, 1);
  assert.equal(metrics.dailyGoalProgressPct, 10);
  assert.equal(metrics.retentionRatePct, 50);
  assert.equal(metrics.totalQuickNotesCount, 1);
  assert.equal(metrics.sourcesInProgressCount, 1);
  assert.equal(metrics.averageReadingProgress, 50);
  assert.equal(metrics.weeklyMinutes, 25);
});

