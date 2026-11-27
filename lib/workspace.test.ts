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
import { clampStudyDuration } from './progress/metrics';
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
