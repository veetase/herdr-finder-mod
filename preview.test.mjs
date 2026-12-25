import test from 'node:test';
import assert from 'node:assert/strict';
import { stripPiFooter, previewBlocks } from './mods/herdr-finder/preview.js';

test('Pi footer with working spinner and extensions is removed, warnings retained', () => {
  const message = 'Result\nWarning: check configuration';
  for (const label of ['', ' Working ']) {
    assert.equal(stripPiFooter(`${message}\n\n──${label}───────────\n\n─────────────\n~/repo (main)\n↑31k ↓2k 2.2%/1.0M\n/remote`), message);
  }
});
test('ordinary dividers are not a footer', () => {
  const text = '──────────\nexample\n──────────\n~/repo\nother text';
  assert.equal(stripPiFooter(text), text);
});
test('indented JS fence, prose and partial Python block', () => {
  const parts = previewBlocks(['Before','  ```js','  const x = 1;', '  ```','After','```py','print(1)']);
  assert.deepEqual(parts.map(p => p.language || p.line), ['Before','javascript','After','python']);
  assert.deepEqual(parts[1].lines, ['  const x = 1;']);
});
