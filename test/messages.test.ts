import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildMessages } from '../src/core/messages';

const logs = [
  { role: 'user' as const, message: 'one', response: 'r1', userId: 1 },
  { role: 'user' as const, message: '[photo: a.jpg]' },
  { role: 'user' as const, message: 'two', response: 'r2', userId: 2 },
  { role: 'user' as const, message: 'three', response: 'r3', userId: 1 },
];

test('system prompt first, new user message last', () => {
  const m = buildMessages({ context: { logs }, userMessage: 'now', systemPrompt: 'sys' });
  assert.deepEqual(m[0], { role: 'system', content: 'sys' });
  assert.deepEqual(m.at(-1), { role: 'user', content: 'now' });
});

test('file-upload markers are dropped', () => {
  const m = buildMessages({ context: { logs }, userMessage: 'q' });
  assert.ok(!m.some((x) => x.content.startsWith('[photo:')));
});

test('windowSize keeps only the latest turns', () => {
  const m = buildMessages({ context: { logs }, userMessage: 'q', windowSize: 1 });
  assert.deepEqual(m.map((x) => x.content), ['', 'three', 'r3', 'q']);
});

test('filterUserId hides other users', () => {
  const m = buildMessages({ context: { logs }, userMessage: 'q', filterUserId: 1 });
  assert.ok(!m.some((x) => x.content === 'two'));
});
