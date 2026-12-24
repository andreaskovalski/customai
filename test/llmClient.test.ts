import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createLLMClient, registerProvider } from '../src/core/llmClient';
import type { LLMProvider } from '../src/core/types';

const msgs = [{ role: 'user' as const, content: 'hi' }];

function fake(name: string, impl: () => Promise<string>): LLMProvider {
  return { name, call: impl } as LLMProvider;
}

beforeEach(() => {
  process.env.MISTRAL_API_KEY = 'x';
  process.env.OPENAI_API_KEY = 'x';
  delete process.env.ANTHROPIC_API_KEY;
});

test('uses the primary engine when it works', async () => {
  registerProvider(fake('mistral', async () => 'from-mistral'));
  registerProvider(fake('openai', async () => 'from-openai'));
  const client = createLLMClient({ engine: 'mistral' });
  assert.equal(await client.callLLM(msgs), 'from-mistral');
  assert.equal(client.getLastEngine(), 'mistral');
});

test('falls back to another configured provider on 5xx', async () => {
  registerProvider(fake('mistral', async () => { throw { response: { status: 503 } }; }));
  registerProvider(fake('openai', async () => 'from-openai'));
  const client = createLLMClient({ engine: 'mistral' });
  assert.equal(await client.callLLM(msgs), 'from-openai');
  assert.equal(client.getLastEngine(), 'openai');
});

test('falls back to another configured provider on 429', async () => {
  registerProvider(fake('mistral', async () => { throw { response: { status: 429 } }; }));
  registerProvider(fake('openai', async () => 'from-openai'));
  const client = createLLMClient({ engine: 'mistral' });
  assert.equal(await client.callLLM(msgs), 'from-openai');
  assert.equal(client.getLastEngine(), 'openai');
});

test('does not fall back on other 4xx errors', async () => {
  registerProvider(fake('mistral', async () => { throw { response: { status: 401 } }; }));
  registerProvider(fake('openai', async () => 'from-openai'));
  const client = createLLMClient({ engine: 'mistral' });
  await assert.rejects(client.callLLM(msgs), (e: any) => e.response.status === 401);
});

test('skips providers without an API key', async () => {
  delete process.env.OPENAI_API_KEY;
  registerProvider(fake('mistral', async () => { throw { code: 'ETIMEDOUT' }; }));
  registerProvider(fake('openai', async () => 'from-openai'));
  const client = createLLMClient({ engine: 'mistral' });
  await assert.rejects(client.callLLM(msgs), (e: any) => e.code === 'ETIMEDOUT');
});
