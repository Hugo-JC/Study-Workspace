import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDocumentBuffer, validateSourceUpload } from './parsers';

test('validateSourceUpload accepts supported matching file types', () => {
  for (const [fileName, mimeType] of [
    ['notas.txt', 'text/plain'],
    ['notas.md', 'text/plain'],
    ['notas.md', 'text/markdown'],
    ['texto.pdf', 'application/pdf'],
    ['texto.pdf', 'application/octet-stream'],
  ]) {
    assert.equal(validateSourceUpload({ fileName, mimeType, sizeBytes: 100 }).ok, true);
  }
});

test('validateSourceUpload rejects mismatched types and invalid sizes', () => {
  assert.equal(validateSourceUpload({ fileName: 'notas.txt', mimeType: 'application/pdf', sizeBytes: 100 }).ok, false);
  assert.equal(validateSourceUpload({ fileName: 'texto.pdf', mimeType: 'text/plain', sizeBytes: 100 }).ok, false);
  assert.equal(validateSourceUpload({ fileName: 'texto.txt', mimeType: 'text/plain', sizeBytes: Number.NaN }).ok, false);
  assert.equal(validateSourceUpload({ fileName: 'texto.txt', mimeType: 'text/plain', sizeBytes: 101, maxBytes: 100 }).ok, false);
});

test('parseDocumentBuffer chooses the parser by the validated extension', async () => {
  const buffer = new TextEncoder().encode('Material de estudo').buffer;
  const result = await parseDocumentBuffer({ buffer, fileName: 'notas.md', mimeType: 'text/plain' });
  assert.equal(result.sourceType, 'md');
  assert.equal(result.text, 'Material de estudo');
  await assert.rejects(() => parseDocumentBuffer({ buffer, fileName: 'notas.exe', mimeType: 'text/plain' }));
});
