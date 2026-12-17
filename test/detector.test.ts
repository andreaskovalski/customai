import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectAndParse } from '../src/parsers/detector';

test('plain text is passed through as "direct"', async () => {
  const r = await detectAndParse('just a question, no links');
  assert.equal(r.source, 'direct');
  assert.equal(r.text, 'just a question, no links');
});
