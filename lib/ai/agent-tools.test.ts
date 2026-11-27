import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWorkspaceManifest,
  executeServerReadTool,
  validateToolCallToPlannedAction,
} from './agent-tools';
import { createSeedWorkspace } from '../data/seed';
import { tiptapJsonToPlainText } from '../documents/chunking';
import { markdownToTipTapJson } from '../documents/markdown-to-tiptap';

test('markdownToTipTapJson converts headings, lists, tasks, and inline marks', () => {
  const md = [
    '# Biologia Celular',
    '',
    'A **mitocôndria** produz `ATP`.',
    '',
    '- Respiração aeróbia',
    '- Cadeia transportadora',
    '',
    '- [x] Rever ciclo de Krebs',
    '- [ ] Fazer quiz',
  ].join('\n');

  const doc = markdownToTipTapJson(md);
  assert.equal(doc.type, 'doc');
  assert.ok(Array.isArray(doc.content));
  assert.equal(doc.content[0]?.type, 'heading');
  assert.equal(doc.content[2]?.type, 'bulletList');
  assert.equal(doc.content[3]?.type, 'taskList');

  const plain = tiptapJsonToPlainText(doc);
  assert.match(plain, /Biologia Celular/);
  assert.match(plain, /mitocôndria/);
  assert.match(plain, /\[x\] Rever ciclo de Krebs/);
});

test('validateToolCallToPlannedAction classifies risk levels accurately', () => {
  const seed = createSeedWorkspace();
  const manifest = buildWorkspaceManifest(seed);

  const createNb = validateToolCallToPlannedAction(
    'create_notebook',
    { tempRef: 'nb_1', title: 'Neurociência', description: 'Sinapses e memória' },
    manifest
  );
  assert.ok(createNb);
  assert.equal(createNb.riskLevel, 'create');
  assert.equal(createNb.tempRef, 'nb_1');

  const editPg = validateToolCallToPlannedAction(
    'edit_page',
    { pageId: 'Introdução à Cibersegurança', mode: 'append', contentMarkdown: '## Notas extra' },
    manifest
  );
  assert.ok(editPg);
  assert.equal(editPg.riskLevel, 'mutate');
  assert.equal(editPg.args.pageId, 'page-cia-01');

  const delNb = validateToolCallToPlannedAction(
    'delete_notebook',
    { notebookId: 'Cibersegurança' },
    manifest
  );
  assert.ok(delNb);
  assert.equal(delNb.riskLevel, 'mutate');
  assert.equal(delNb.args.notebookId, 'nb-cyber-01');

  const nav = validateToolCallToPlannedAction(
    'navigate_to_view',
    { destination: 'quiz', targetRef: 'quiz-cyber-01', autoNavigate: false },
    manifest
  );
  assert.ok(nav);
  assert.equal(nav.riskLevel, 'navigate');

  const invalid = validateToolCallToPlannedAction('create_notebook', { title: '' }, manifest);
  assert.equal(invalid, null);
});

test('executeServerReadTool reads page content and notebook details from manifest', () => {
  const seed = createSeedWorkspace();
  const manifest = buildWorkspaceManifest(seed);

  const pageRes = executeServerReadTool(
    'read_page_content',
    { pageId: 'page-cia-01' },
    manifest
  );
  assert.equal(pageRes.id, 'page-cia-01');
  assert.match(String(pageRes.content), /Tríade CIA/);

  const nbRes = executeServerReadTool(
    'get_notebook_details',
    { notebookId: 'nb-cyber-01' },
    manifest
  );
  assert.ok(Array.isArray(nbRes.pages));
  assert.ok(nbRes.pages.length >= 2);
});
