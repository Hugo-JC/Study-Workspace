import test from 'node:test';
import assert from 'node:assert/strict';
import { collapseDiff, diffLines, diffStats } from './diff';
import { addTask, headings, parseDeckCards, parseTasks, splitIntoPages, toggleTask, wordCount } from './markdown';

test('diffLines finds added and removed lines with line numbers', () => {
  const ops = diffLines('a\nb\nc', 'a\nB\nc\nd');
  assert.deepEqual(diffStats(ops), { added: 2, removed: 1 });
  assert.equal(ops.find((op) => op.type === 'del')?.text, 'b');
  assert.equal(ops.filter((op) => op.type === 'add').map((op) => op.text).join(','), 'B,d');
  assert.equal(ops.at(-1)?.newNo, 4);
});

test('diffLines on identical text has no changes', () => {
  assert.deepEqual(diffStats(diffLines('x\ny', 'x\ny')), { added: 0, removed: 0 });
});

test('collapseDiff keeps context around changes', () => {
  const before = Array.from({ length: 20 }, (_, i) => `l${i}`).join('\n');
  const after = before.replace('l10', 'changed');
  const chunks = collapseDiff(diffLines(before, after), 2);
  assert.equal(chunks[0].type, 'gap');
  assert.ok(chunks.some((c) => c.type === 'ops' && c.ops.some((op) => op.text === 'changed')));
});

test('tasks can be parsed, toggled and added', () => {
  const md = '# Plano\n\n- [ ] Ler\n- [x] Resumir';
  assert.deepEqual(parseTasks(md).map((t) => t.done), [false, true]);
  const toggled = toggleTask(md, 2);
  assert.equal(parseTasks(toggled)[0].done, true);
  const added = addTask(md, 'Rever');
  assert.equal(parseTasks(added).length, 3);
  assert.match(addTask('Intro', 'Primeira'), /## Tarefas\n\n- \[ \] Primeira/);
});

test('headings and word count', () => {
  assert.deepEqual(headings('# A\ntext\n## B').map((h) => h.level), [1, 2]);
  assert.equal(wordCount('# Olá mundo\n\n- [ ] três'), 3);
});

test('shared notebooks split back into pages and decks into cards', () => {
  const { intro, pages } = splitIntoPages('Descrição\n\n## Um\n\ntexto\n\n## Dois\n\nmais', 'Fallback');
  assert.equal(intro, 'Descrição');
  assert.deepEqual(pages.map((p) => p.title), ['Um', 'Dois']);
  assert.deepEqual(parseDeckCards('Deck\n\n### 1. Pergunta\n\nResposta\n\n### 2. Outra\n\nR2'), [{ front: 'Pergunta', back: 'Resposta' }, { front: 'Outra', back: 'R2' }]);
});
