import assert from 'node:assert/strict';
import test from 'node:test';
import { applyDictationCorrection } from './autocorrect';

test('converts Portuguese voice punctuation and newline commands', () => {
  const input = 'olá mundo vírgula isto é um teste ponto final nova linha segundo parágrafo ponto de interrogação';
  const output = applyDictationCorrection(input, { lang: 'pt-PT', capitalizeStart: true });
  assert.equal(output, 'Olá mundo, isto é um teste.\nSegundo parágrafo?');
});

test('fixes common Portuguese dictation typos and collapses repeated words', () => {
  const input = 'voce nao nao pode deixar tambem a definicao do codigo';
  const output = applyDictationCorrection(input, { lang: 'pt-BR', capitalizeStart: true });
  assert.equal(output, 'Você não pode deixar também a definição do código');
});

test('converts English voice commands and common contractions', () => {
  const input = 'i cant believe teh test works comma new line next sentence question mark';
  const output = applyDictationCorrection(input, { lang: 'en-US', capitalizeStart: true });
  assert.equal(output, "I can't believe the test works,\nNext sentence?");
});

test('returns empty string for blank input', () => {
  assert.equal(applyDictationCorrection('   ', { lang: 'pt-PT' }), '');
});
