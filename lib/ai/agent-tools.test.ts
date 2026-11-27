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

test('action-definitions validates all executable actions and multi-step plans', async () => {
  const {
    parseMultiStepAgentPlan,
    validateAgentToolArgs,
  } = await import('../../features/assistant/action-definitions');

  const multiPlan = parseMultiStepAgentPlan({
    actions: [
      {
        action: 'createNotebook',
        args: { tempRef: 'nb_1', title: 'Física Quântica', description: 'Introdução' },
      },
      {
        action: 'createPage',
        args: {
          notebookRef: 'nb_1',
          title: 'Dualidade Onda-Partícula',
          contentMarkdown: '# Dualidade\n\nExperiência da dupla fenda.',
        },
      },
      {
        action: 'addFlashcard',
        args: {
          notebookRef: 'nb_1',
          front: 'O que mede a constante de Planck?',
          back: 'A relação entre energia de um fotão e frequência.',
        },
      },
      {
        action: 'createQuiz',
        args: {
          notebookRef: 'nb_1',
          title: 'Quiz Quântica',
          questions: [
            {
              question_type: 'true_false',
              prompt: 'A luz apresenta comportamento corpuscular e ondulatório.',
              options: ['Verdadeiro', 'Falso'],
              answer_key: 'Verdadeiro',
              explanation: 'Propriedade fundamental da mecânica quântica.',
            },
          ],
        },
      },
      {
        action: 'navigate',
        args: { destination: 'notebook', targetRef: 'nb_1', autoNavigate: false },
      },
    ],
  });

  assert.ok(multiPlan);
  assert.equal(multiPlan.actions.length, 5);
  assert.equal(multiPlan.actions[0].tool, 'create_notebook');
  assert.equal(multiPlan.actions[2].tool, 'add_flashcard');
  assert.equal(multiPlan.actions[3].tool, 'create_quiz');
  assert.equal(multiPlan.actions[4].tool, 'navigate_to_view');

  const editNb = validateAgentToolArgs('editNotebook', {
    notebookRef: 'nb-cyber-01',
    title: 'Cibersegurança Avançada',
  });
  assert.ok(editNb);
  assert.equal(editNb.tool, 'update_notebook');
  assert.equal(editNb.data.notebookId, 'nb-cyber-01');

  const seed = createSeedWorkspace();
  const manifest = buildWorkspaceManifest(seed);
  const addCardAction = validateToolCallToPlannedAction(
    'add_flashcard',
    {
      notebookRef: 'nb-cyber-01',
      front: 'O que é a Tríade CIA?',
      back: 'Confidencialidade, Integridade e Disponibilidade.',
    },
    manifest
  );
  assert.ok(addCardAction);
  assert.equal(addCardAction.tool, 'add_flashcard');
  assert.equal(addCardAction.riskLevel, 'create');
});

test('daily AI quota status tracks usage and blocks once limit is reached', async () => {
  const {
    AI_DAILY_REQUEST_LIMIT,
    checkAndIncrementDailyQuota,
    getDailyQuotaStatus,
  } = await import('./gemini');

  const testClientKey = `test-client-${Date.now()}`;
  const initial = getDailyQuotaStatus(testClientKey);
  assert.equal(initial.used, 0);
  assert.equal(initial.remaining, AI_DAILY_REQUEST_LIMIT);
  assert.equal(initial.exceeded, false);

  for (let i = 0; i < AI_DAILY_REQUEST_LIMIT; i += 1) {
    const step = checkAndIncrementDailyQuota(testClientKey);
    assert.equal(step.allowed, true);
    assert.equal(step.used, i + 1);
  }

  const afterLimit = getDailyQuotaStatus(testClientKey);
  assert.equal(afterLimit.used, AI_DAILY_REQUEST_LIMIT);
  assert.equal(afterLimit.remaining, 0);
  assert.equal(afterLimit.exceeded, true);

  const blocked = checkAndIncrementDailyQuota(testClientKey);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
});


