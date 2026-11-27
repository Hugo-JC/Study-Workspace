import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDocumentStats,
  extractHeadingsFromTipTap,
  getCoverGradient,
} from './presets';
import type { TipTapNode } from '../../types/workspace';

test('getCoverGradient resolves preset IDs and safe CSS gradients', () => {
  assert.ok(getCoverGradient('ocean-mist')?.includes('linear-gradient'));
  assert.equal(getCoverGradient('non-existent'), null);
  assert.equal(getCoverGradient(null), null);
});

test('computeDocumentStats calculates words, chars and reading minutes accurately', () => {
  assert.deepEqual(computeDocumentStats('   '), {
    words: 0,
    characters: 0,
    readingMinutes: 0,
  });

  const stats = computeDocumentStats('Segurança da informação protege dados críticos.');
  assert.equal(stats.words, 6);
  assert.equal(stats.readingMinutes, 1);
});

test('extractHeadingsFromTipTap extracts ordered headings H1-H3 ignoring empty ones', () => {
  const doc: TipTapNode = {
    type: 'doc',
    content: [
      { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Visão Geral' }] },
      { type: 'paragraph', content: [{ type: 'text', text: 'Corpo do texto' }] },
      { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Arquitetura' }] },
      { type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text: '   ' }] },
      { type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text: 'Detalhes' }] },
    ],
  };

  const headings = extractHeadingsFromTipTap(doc);
  assert.equal(headings.length, 3);
  assert.deepEqual(
    headings.map((h) => ({ level: h.level, text: h.text })),
    [
      { level: 1, text: 'Visão Geral' },
      { level: 2, text: 'Arquitetura' },
      { level: 3, text: 'Detalhes' },
    ]
  );
});
